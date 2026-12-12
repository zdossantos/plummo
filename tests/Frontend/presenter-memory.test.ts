import { expect, test } from 'bun:test';
import { PresenterMemory } from '../../resources/js/lib/presenterMemory';
import type { ChoiceGame, Snapshot } from '../../resources/js/types/rooms';

const players = [1, 2, 3].map((id) => ({
    id,
    status: 'connected',
    name: 'Jo',
}));
const win = [10, 4, 0];
function snap(
    phase: ChoiceGame['phase'],
    number = 1,
    scores = win,
    answers: number[] = [],
    id = 1,
    time = 105,
): Snapshot {
    const byId = (a: number[]) =>
        Object.fromEntries(a.map((x, i) => [i + 1, x]));
    return {
        serverTime: time,
        me: null,
        room: { code: 'ABCD', players, ranking: players },
        game: {
            id,
            type: 'quiz',
            phase,
            scores: byId(scores),
            settings: { duration: 10 },
            deadline: 110,
            round: {
                number,
                total: 8,
                correct: 0,
                choices: ['A', 'B', 'C'],
                answers: byId(answers),
            },
        },
    } as unknown as Snapshot;
}
const reveal = (
    m: PresenterMemory,
    n: number,
    scores = win,
    answers: number[] = [],
    time = 105,
) =>
    m.observe(
        snap('answer', n, scores, [], 1, time),
        snap('reveal', n, scores, answers, 1, time),
    ).events[0]?.ids[0];
const end = (m: PresenterMemory, id: number, scores = win) =>
    m.observe(
        snap('reveal', 8, scores, [], id),
        snap('results', 8, scores, [], id),
    ).events[0]?.ids[0];

test('one streak per finished game survives reload, ties and changes of room break it', () => {
    const m = new PresenterMemory('{');
    expect(end(m, 1)).toBeUndefined();
    const next = new PresenterMemory(JSON.stringify(m));
    expect(next.observe(null, snap('results', 8)).events).toEqual([]);
    expect(end(next, 1)).toBeUndefined();
    expect(end(next, 2)).toBe('FR441');
    expect(end(next, 3)).toBe('FR445');
    expect(end(next, 4, [0, 9, 1])).toBe('FR449');
    expect(end(next, 5, [0, 9, 9])).toBeUndefined();
    expect(end(next, 6, [0, 9, 1])).toBeUndefined();
    const lobby = { ...snap('answer'), game: null };
    expect(next.observe(snap('results', 8), lobby).stage).toBe('encore');
    expect(
        next.observe(null, { ...lobby, room: { ...lobby.room, code: 'EFGH' } })
            .stage,
    ).toBe('welcome');
    expect(JSON.stringify(m)).not.toContain('Jo');
});
test('only strict leaders returning from behind trigger a comeback', () => {
    const m = new PresenterMemory();
    reveal(m, 1);
    expect(reveal(m, 2, [10, 20, 5])).toBeUndefined();
    expect(reveal(m, 3, [22, 20, 5])).toBe('FR453');
    expect(reveal(m, 4, [22, 20, 30])).toBe('FR457');
    expect(reveal(m, 4, [22, 20, 30])).toBeUndefined();
});
test('collective answers and individual streaks need complete consecutive reveals', () => {
    const m = new PresenterMemory();
    expect(reveal(m, 1, win, [2, 2, 2])).toBe('FR465');
    expect(reveal(m, 2, win, [0, 0, 0])).toBeUndefined();
    expect(reveal(m, 3, win, [0, 0, 0])).toBe('FR469');
    expect(reveal(m, 4, win, [1, 0, 1])).toBeUndefined();
    expect(reveal(m, 5, win, [2, 0, 1])).toBe('FR473');
    expect(reveal(m, 6, win, [1, 1])).toBeUndefined();
    expect(reveal(m, 8, win, [2, 0, 1])).toBeUndefined();
});
test('fast answers exclude resumption, modified clocks, phones and stale snapshots', () => {
    const fast = snap('reveal', 1, win, [0, 1, 0], 1, 102);
    const before = snap('answer', 1, win, [], 1, 101);
    const m = new PresenterMemory();
    expect(m.observe(null, fast).events).toEqual([]);
    expect(m.observe(before, fast).events).toEqual([]);
    expect(reveal(new PresenterMemory(), 1, win, [0, 1, 0], 102)).toBe('FR461');
    const paused = new PresenterMemory();
    paused.observe(before, {
        ...before,
        game: { ...before.game!, phase: 'paused' },
    });
    expect(paused.observe(before, fast).events).toEqual([]);
    expect(new PresenterMemory().observe(snap('answer'), fast).events).toEqual(
        [],
    );
    expect(
        new PresenterMemory().observe(before, {
            ...fast,
            me: fast.room.players[0],
        }).events,
    ).toEqual([]);
    before.game!.settings.bonuses = true;
    expect(new PresenterMemory().observe(before, fast).events).toEqual([]);
});
test('a disconnect during a reveal breaks the quiz streak and silence survives missed rounds', () => {
    const m = new PresenterMemory();
    reveal(m, 1, win, [0, 0, 0]);
    const before = snap('answer', 2);
    before.room.players = before.room.players.map((p) =>
        p.id === 3 ? { ...p, status: 'disconnected' } : p,
    );
    expect(m.observe(before, snap('reveal', 2, win, [0, 0, 0])).events).toEqual(
        [],
    );
    expect(reveal(m, 3, win, [0, 0, 0])).toBeUndefined();
    expect(reveal(m, 5, win, [0, 0, 0])).toBeUndefined();
});
test('tone develops over observed rounds and resets for another room', () => {
    const m = new PresenterMemory();
    const tones = Array.from(
        { length: 8 },
        (_, i) => m.observe(snap('answer', i + 1), snap('reveal', i + 1)).stage,
    );
    expect(tones).toEqual([
        'welcome',
        'friendly',
        'friendly',
        'friendly',
        'teasing',
        'teasing',
        'teasing',
        'final',
    ]);
});

test('a pair trading the top two places by a point gets a rivalry cue', () => {
    const m = new PresenterMemory();
    reveal(m, 1, [10, 7, 0]);
    const restored = new PresenterMemory(JSON.stringify(m));
    expect(reveal(restored, 2, [10, 11, 0])).toBe('FR115');
    expect(reveal(restored, 3, [12, 11, 0])).toBe('FR453');
    const tied = new PresenterMemory();
    reveal(tied, 1, [10, 7, 7]);
    expect(reveal(tied, 2, [10, 11, 7])).toBeUndefined();
});

test('older sessions preserve their leader without inventing a runner-up', () => {
    const m = new PresenterMemory();
    reveal(m, 1, [10, 7, 0]);
    const old = JSON.parse(JSON.stringify(m));
    delete old.second;
    const restored = new PresenterMemory(JSON.stringify(old));
    expect(reveal(restored, 2, [10, 11, 0])).toBeUndefined();
    expect(reveal(restored, 3, [12, 11, 0])).toBe('FR453');
});
