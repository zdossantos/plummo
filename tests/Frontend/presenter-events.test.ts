import { expect, test } from 'bun:test';
import {
    presenterAllowed,
    presenterEvents,
} from '../../resources/js/lib/presenterEvents';
import type {
    GameState,
    PartyState,
    Player,
    Snapshot,
} from '../../resources/js/types/rooms';

const player = (id: number, status: Player['status'] = 'connected') =>
    ({ id, status, name: 'Jo' }) as Player;
const trio = [player(1), player(2), player(3)];
function tv(
    game: GameState | null = null,
    players = trio,
    serverTime = 100,
    party: PartyState | null = null,
): Snapshot {
    return {
        me: null,
        serverTime,
        game,
        room: { code: 'ABCD', party, players, ranking: players },
    } as Snapshot;
}
function game(
    type: GameState['type'],
    phase: GameState['phase'],
    data = {},
    round = {},
) {
    return {
        id: 11,
        type,
        phase,
        deadline: 110,
        scores: { 1: 0, 2: 0, 3: 0 },
        ...data,
        round: { number: 1, awards: {}, ...round },
    } as GameState;
}
const ids = (a: Snapshot | null, b: Snapshot) =>
    presenterEvents(a, b).flatMap((e) => e.ids);

test('welcome only in an empty lobby, no content replay after a reload', () => {
    const lobby = tv(null, []);
    expect(ids(null, lobby)).toContain('FR001');
    expect(ids(null, tv())).toEqual([]);
    expect(ids(null, tv(game('quiz', 'results')))).toEqual([]);
    expect(ids(lobby, lobby)).toEqual([]);
    expect(ids(lobby, tv(null, [player(1)]))).toContain('FR016');
    expect(ids(lobby, tv())).toEqual(['FR019']);
    expect(
        ids(tv(null, [player(1, 'disconnected')]), tv(null, [player(1)])),
    ).toEqual(['FR020']);
    expect(ids(tv(), tv(null, [player(3), player(2), player(1)]))).toEqual([]);
});
test('quiet while paused, speaking, giving clues or listening, never on a phone', () => {
    for (const g of [
        game('quiz', 'paused'),
        game('quiz', 'resuming'),
        game('tribunal', 'speaking_first'),
        game('tribunal', 'speaking_second'),
        game('impostor', 'preparing'),
        game('blind_test', 'answer'),
        game('blind_test', 'reveal'),
    ]) {
        expect(presenterAllowed(tv(g))).toBe(false);
        expect(ids(tv(), tv(g))).toEqual([]);
    }
    expect(presenterAllowed({ ...tv(), me: player(1) })).toBe(false);
});
test('announce one game intro, skip resumes and stale transitions', () => {
    const now = tv(game('social', 'voting'));
    expect(ids(tv(), now)).toContain('FR048');
    expect(ids(now, now)).toEqual([]);
    expect(ids(tv(game('social', 'resuming')), now)).toEqual([]);
    expect(ids(tv(null, trio, 101), now)).toEqual([]);
    expect(ids(tv(), tv(game('quiz', 'answer', {}, { number: 3 })))).toEqual(
        [],
    );
});
test('countdown crosses once and respects actual remaining time and frozen clocks', () => {
    const g = game('quiz', 'answer');
    const before = tv(g, trio, 104),
        after = tv(g, trio, 106.1);
    const [cue] = presenterEvents(before, after);
    expect(cue.ids).toContain('FR071');
    expect(cue.windowMs).toBeCloseTo(3900, -1);
    expect(ids(after, tv(g, trio, 107))).toEqual([]);
    expect(ids(before, tv(g, trio, 111))).toEqual([]);
    expect(
        ids(
            before,
            tv(
                { ...g, bonuses: { clock: { frozenValue: 4 } } } as GameState,
                trio,
                106,
            ),
        ),
    ).toEqual([]);
});
test('one correct answer only after public reveal and not on duplicate ticks', () => {
    const a = tv(game('quiz', 'answer'));
    const b = tv(
        game(
            'quiz',
            'reveal',
            { deadline: 103 },
            { answers: { 1: 2, 2: 3 }, correct: 2 },
        ),
    );
    expect(ids(a, b)).toContain('FR081');
    expect(ids(b, b)).toEqual([]);
    expect(ids(a, tv(game('quiz', 'reveal', {}, { correct: null })))).toEqual(
        [],
    );
    expect(
        ids(
            a,
            tv(
                game(
                    'quiz',
                    'reveal',
                    {},
                    { answers: { 1: 2, 2: 2 }, correct: 2 },
                ),
            ),
        ),
    ).not.toContain('FR087');
});
test('a passed vote is not unanimity, canceled rounds do not trigger reactions', () => {
    const a = tv(game('social', 'voting'));
    function b(count: number, canceled = false) {
        return tv(
            game(
                'social',
                'reveal',
                {},
                {
                    totals: { 1: count, 2: 0, 3: 0 },
                    candidates: [1, 2, 3],
                    canceled,
                },
            ),
        );
    }
    expect(ids(a, b(2))).toEqual([]);
    expect(ids(a, b(3))).toContain('FR082');
    expect(ids(a, b(3, true))).toEqual([]);
});
test('public outcomes of drawing, chain and impostor', () => {
    expect(
        ids(
            tv(game('drawing', 'drawing')),
            tv(
                game(
                    'drawing',
                    'reveal',
                    {},
                    { word: 'chat', awards: { 1: 30, 2: 65 } },
                ),
            ),
        ),
    ).toEqual(['FR091']);
    expect(
        ids(
            tv(game('chain', 'drawing')),
            tv(game('chain', 'reveal', {}, { entries: [{}, {}] })),
        ),
    ).toEqual(['FR095']);
    expect(
        ids(
            tv(game('impostor', 'voting')),
            tv(game('impostor', 'reveal', {}, { impostor: 2, winners: [2] })),
        ),
    ).toEqual(['FR093']);
});
test('wheel uses the party clock over the previous results and never names a choice', () => {
    const results = game('quiz', 'results');
    const p = {
        id: 'wheel',
        step: 0,
        mode: 'free',
        phase: 'wheel',
        options: ['quiz', 'drawing'],
        deadline: 103,
    } as PartyState;
    const spin = tv(results, trio, 100, p),
        stop = tv(results, trio, 103, p);
    expect(ids(tv(results), spin)).toContain('FR037');
    expect(ids(spin, stop)).toContain('FR041');
    expect(ids(stop, stop)).toEqual([]);
});
test('tied podium, neutral individual win, target reached, and cooperative party', () => {
    const a = tv(game('quiz', 'reveal'));
    const result = (scores: Record<number, number>, targetReached = false) =>
        game('quiz', 'results', { scores, targetReached });
    expect(ids(a, tv(result({ 1: 65, 2: 65 })))).toContain('FR127');
    const win = ids(a, tv(result({ 1: 100, 2: 65 })));
    expect(win).toContain('FR123');
    expect(win).not.toContain('FR121');
    expect(ids(a, tv(result({ 1: 100, 2: 65 }, true)))).toEqual(['FR134']);
    const party = {
        mode: 'coop',
        phase: 'awards',
        id: 'coop',
        step: 1,
        coopWon: false,
    } as PartyState;
    const loss = ids(a, tv(result({ 1: 100, 2: 65 }), trio, 100, party));
    expect(loss).toContain('FR131');
    expect(loss).not.toContain('FR123');
});
test('a new visible drawing prank can be mentioned once, never an old effect', () => {
    const a = tv(game('drawing', 'drawing'));
    const b = tv(
        game('drawing', 'drawing', {
            bonuses: {
                effects: [
                    { kind: 'mirror', id: 'X', startedAt: 100, expiresAt: 110 },
                ],
            },
        }),
    );
    expect(ids(a, b)).toContain('FR101');
    expect(ids(b, b)).toEqual([]);
    expect(ids(a, { ...b, serverTime: 104 })).toEqual([]);
});

test('react only to observed standings changes in the current game at reveal', () => {
    const before = tv(
        game('quiz', 'answer', { scores: { 1: 20, 2: 15, 3: 10 } }),
    );
    const after = (scores: Record<number, number>) =>
        tv(
            game(
                'quiz',
                'reveal',
                { scores },
                { correct: 0, answers: { 1: 1, 2: 0, 3: 0 } },
            ),
        );
    expect(ids(before, after({ 1: 20, 2: 21, 3: 30 }))).toContain('FR111');
    expect(ids(before, after({ 1: 20, 2: 21, 3: 19 }))).toContain('FR115');
    expect(ids(before, after({ 1: 20, 2: 25, 3: 25 }))).toContain('FR112');
    expect(ids(before, after({ 1: 20, 2: 20, 3: 20 }))).toContain('FR119');
    expect(ids(before, after({ 1: 20, 2: 25, 3: 15 }))).toContain('FR114');
    expect(ids(before, after({ 1: 20, 2: 25 }))).toEqual([]);
    expect(ids(before, after({ 1: 20, 2: 15, 3: 10 }))).toEqual([]);
});

test('debate votes stay silent through countdown and allow the verdict', () => {
    for (const type of ['tribunal', 'impostor'] as const) {
        const vote = tv(game(type, 'voting'));
        expect(presenterAllowed(vote)).toBeFalse();
        expect(ids(vote, { ...vote, serverTime: 106 })).toEqual([]);
    }
});

test('a cooperative reveal never announces individual rivals', () => {
    const party = { mode: 'coop', phase: 'playing' } as PartyState;
    const from = tv(
        game('quiz', 'answer', { scores: { 1: 3, 2: 2, 3: 1 } }),
        trio,
        100,
        party,
    );
    const to = tv(
        game('quiz', 'reveal', { scores: { 1: 3, 2: 4, 3: 1 } }),
        trio,
        101,
        party,
    );
    expect(ids(from, to)).toEqual([]);
});
