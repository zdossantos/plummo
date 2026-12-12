import { expect, test, setSystemTime } from 'bun:test';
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

test('Retry-After survives realtime, foreground actions and a reconnect', () => {
    const room = setup();
    room.presence.resume();
    room.requests.throttle(true, '10');
    room.finish(false);
    room.presence.invalidate();
    const action = room.requests.begin(false)!;
    expect(action).not.toBeNull();
    room.requests.finish(action);
    room.presence.settled();
    room.presence.pause();
    room.presence.resume();
    expect(room.reads()).toBe(1);
    expect(room.delays()).toHaveLength(1);
    expect(room.delays()[0]).toBeGreaterThan(9000);
    expect(room.delays()[0]).toBeLessThanOrEqual(10000);
});

test('limited actions do not interrupt presence and never replay', () => {
    const requests = new RoomRequests();
    requests.throttle(false, '5');
    const ticket = requests.begin(true)!;
    expect(requests.begin(false)).toBeNull();
    expect(requests.current(ticket)).toBe(true);
    expect(ticket.controller.signal.aborted).toBe(false);
});

test('expired throttles allow a single new poll and an explicit action', () => {
    const start = Date.now();
    setSystemTime(start);
    try {
        const room = setup();
        room.presence.resume();
        room.requests.throttle(true, '3');
        room.requests.throttle(false, '4');
        room.finish(false);
        setSystemTime(start + 3000);
        room.tick();
        expect(room.reads()).toBe(2);
        expect(room.requests.begin(false)).toBeNull();
        room.finish();
        expect(room.delays()).toEqual([2000]);
        setSystemTime(start + 4000);
        expect(room.requests.begin(false)).not.toBeNull();
    } finally {
        setSystemTime();
    }
});
