import { expect, test } from 'bun:test';
import { RoomPresence } from '../../resources/js/lib/room-presence';
import { RoomRequests } from '../../resources/js/lib/room-requests';

function setup() {
    const requests = new RoomRequests();
    const timers = new Map<() => void, number>();
    let reads = 0;
    let drawing = false;
    let ticket: NonNullable<ReturnType<RoomRequests['begin']>>;
    const presence = new RoomPresence(
        requests,
        () => {
            ticket = requests.begin(true)!;
            reads++;
        },
        () => drawing,
        (run, delay) => {
            timers.set(run, delay);
            return () => timers.delete(run);
        },
    );
    return {
        presence,
        requests,
        reads: () => reads,
        finish: (ok = true) => {
            if (requests.finish(ticket)) presence.settled(ok);
        },
        draw: () => {
            drawing = true;
        },
        delays: () => [...timers.values()],
        tick: () => {
            const run = [...timers.keys()][0];
            timers.delete(run);
            run();
        },
    };
}

test('realtime bursts replace a fallback with a single trailing refresh', () => {
    const room = setup();
    room.presence.resume();
    room.finish();
    expect(room.delays()).toEqual([2000]);
    for (let i = 0; i < 10; i++) room.presence.invalidate();
    expect(room.delays()).toEqual([150]);
    room.tick();
    expect(room.reads()).toBe(2);
    for (let i = 0; i < 10; i++) room.presence.invalidate();
    room.finish();
    expect(room.delays()).toEqual([150]);
    room.tick();
    room.draw();
    room.finish();
    expect(room.delays()).toEqual([300]);
});

test('a due heartbeat waits for the action instead of interrupting it', () => {
    const room = setup();
    room.presence.resume();
    room.finish();
    const action = room.requests.begin(false)!;
    room.tick();
    expect(room.reads()).toBe(1);
    expect(action.controller.signal.aborted).toBe(false);
    room.requests.finish(action);
    room.presence.settled();
    expect(room.reads()).toBe(2);
});

test('late completion of a preempted heartbeat cannot schedule duplicate reads', () => {
    const room = setup();
    room.presence.resume();
    const action = room.requests.begin(false)!;
    room.presence.invalidate();
    room.finish(false);
    expect(room.delays()).toEqual([]);
    room.requests.finish(action);
    room.presence.settled();
    expect(room.delays()).toEqual([150]);
});

test('a failing drawing screen backs off despite broadcasts and recovers immediately online', () => {
    const room = setup();
    room.draw();
    room.presence.resume();
    for (const delay of [2000, 4000, 8000, 8000]) {
        room.presence.invalidate();
        room.finish(false);
        room.presence.invalidate();
        expect(room.delays()).toEqual([delay]);
        room.tick();
    }
    room.finish(false);
    room.presence.pause();
    expect(room.delays()).toEqual([]);
    room.presence.resume();
    expect(room.reads()).toBe(6);
    room.finish();
    expect(room.delays()).toEqual([300]);
});

test('paused presence never restarts from late events or completions', () => {
    const room = setup();
    room.presence.invalidate();
    expect(room.delays()).toEqual([]);
    room.presence.resume();
    room.presence.pause();
    room.presence.invalidate();
    room.finish();
    expect(room.delays()).toEqual([]);
    expect(room.reads()).toBe(1);
});

test('going offline cancels stale presence without interrupting an action', () => {
    const room = setup();
    room.presence.resume();
    room.presence.pause();
    expect(room.requests.pending).toBe(false);
    room.presence.resume();
    expect(room.reads()).toBe(2);
    const action = room.requests.begin(false)!;
    room.presence.pause();
    expect(room.requests.current(action)).toBe(true);
    expect(action.controller.signal.aborted).toBe(false);
});

test('an online signal during an action becomes one immediate trailing read', () => {
    const room = setup();
    const action = room.requests.begin(false)!;
    room.presence.resume();
    room.presence.resume();
    expect(room.reads()).toBe(0);
    room.requests.finish(action);
    room.presence.settled();
    expect(room.reads()).toBe(1);
    room.finish();
    expect(room.delays()).toEqual([2000]);
});

test('a replaced retry does not mute the next realtime invalidation', () => {
    const room = setup();
    room.presence.resume();
    room.finish(false);
    room.tick();
    const action = room.requests.begin(false)!;
    room.finish(false);
    room.requests.finish(action);
    room.presence.settled();
    room.presence.invalidate();
    expect(room.delays()).toEqual([150]);
});
