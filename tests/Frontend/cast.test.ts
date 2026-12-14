import { expect, test } from 'bun:test';
import {
    CastDirector,
    parseGesture,
    gestureFor,
} from '../../resources/js/lib/cast';
import type { RoomState, GameState } from '../../resources/js/types/rooms';
const room = (ids = [1, 2, 3]) =>
    ({
        code: 'ABC',
        chatEnabled: true,
        players: ids.map((id) => ({
            id,
            name: 'P' + id,
            status: 'connected',
            score: 0,
        })),
        ranking: [],
    }) as unknown as RoomState;
const game = (
    number: number,
    awards: Record<number, number>,
    phase = 'reveal',
) =>
    ({
        type: 'quiz',
        id: 4,
        phase,
        round: { number, awards },
        scores: awards,
    }) as GameState;
test('no replay on mount, poll, reconnect or private answer', () => {
    const d = new CastDirector(),
        r = room(),
        g = game(1, { 1: 5 });
    expect(d.observe(r, g, 1, true)).toBeNull();
    expect(d.observe(r, g, 2, true)).toBeNull();
    expect(d.observe(r, game(2, { 2: 5 }, 'answer'), 3, true)).toBeNull();
    d.observe(r, null, 4, false);
    expect(d.observe(room(), game(2, { 2: 5 }), 5, true)).toBeNull();
    expect(d.observe(room([1, 2, 3, 4]), null, 6, true)?.actor).toBe(4);
});
test('shared wins build bonds, loss streaks build determination and comebacks', () => {
    const d = new CastDirector(),
        r = room();
    d.observe(r, game(1, {}, 'answer'), 1, true);
    const win = (n: number) =>
        d.observe(r, game(n, { 1: 4, 2: 4, 3: 0 }), n, true);
    expect(win(1)?.kind).toBe('five');
    expect(win(1)).toBeNull();
    expect(win(2)?.kind).toBe('buddies');
    expect(d.feeling(3)).toBe('focus');
    expect(d.observe(r, game(3, { 3: 6 }), 4, true)?.kind).toBe('comeback');
    expect(r.players[2].score).toBe(0);
});
test('gesture targets must be unambiguous and gestures expire', () => {
    const r = room();
    expect(parseGesture('❤️ → P2', r.players, 1)?.target).toBe(2);
    expect(parseGesture('❤️ → P1', r.players, 1)).toBeNull();
    expect(parseGesture('hello', r.players, 1)).toBeNull();
    expect(gestureFor(-45, 650)).toBe('🚀');
    expect(gestureFor(0, 600)).toBe('🥳');
    expect(gestureFor(0, 150)).toBeNull();
    const d = new CastDirector();
    d.observe(r, null, 1, true);
    r.players[0].chat = { message: '👏', expiresAt: 6 };
    expect(d.observe(r, null, 7, true)).toBeNull();
});
test('quiz awards omit incorrect answers and a wrong answer still breaks a streak', () => {
    const r = room(),
        d = new CastDirector();
    d.observe(r, null, 1, true);
    const reveal = (i: number, awards: Record<number, number>) => {
        const g = game(i, awards);
        Object.assign(g.round, { answers: { 1: 1, 2: 0 } });
        return d.observe(r, g, i, true);
    };
    reveal(1, { 1: 5 });
    reveal(2, { 1: 5 });
    expect(d.feeling(1)).toBe('proud');
    expect(d.feeling(2)).toBe('focus');
    expect(reveal(3, { 2: 4 })?.kind).toBe('comeback');
    expect(d.feeling(1)).toBeUndefined();
});
test('chain follows the revealed creators, connections stay within public teams', () => {
    const r = room(),
        d = new CastDirector();
    d.observe(r, null, 1, true);
    const g = game(1, {});
    Object.assign(g, { type: 'chain' });
    Object.assign(g.round, { entries: [{ player: 3 }, { player: 2 }] });
    expect(d.observe(r, g, 2, true)).toEqual({
        kind: 'pass',
        actor: 3,
        target: 2,
    });
    const c = game(2, { 2: 1, 3: 1 });
    Object.assign(c, { type: 'connection' });
    Object.assign(c.round, { links: [[3, 2]] });
    expect(d.observe(r, c, 3, true)).toEqual({
        kind: 'link',
        actor: 3,
        target: 2,
    });
});
test('a gesture never starts during play or when chat is disabled', () => {
    const r = room(),
        d = new CastDirector();
    d.observe(r, null, 1, true);
    r.chatEnabled = false;
    r.players[0].chat = { message: '💃', expiresAt: 6 };
    expect(d.observe(r, null, 2, true)).toBeNull();
    r.chatEnabled = true;
    d.observe(r, game(1, {}, 'answer'), 3, true);
    r.players[0].chat = { message: '💃', expiresAt: 9 };
    expect(d.observe(r, game(1, {}, 'answer'), 4, true)).toBeNull();
});
test('a public shield identifies the defender without a target field, with no replay', () => {
    const r = room(),
        d = new CastDirector();
    d.observe(r, game(1, {}, 'answer'), 1, true);
    const g = game(1, {}, 'answer');
    Object.assign(g, {
        bonuses: {
            launches: [
                { id: 'a', kind: 'bomb', at: 2, actorId: 1 },
                { id: 'b', kind: 'shield', at: 2, actorId: 2, reaction: true },
            ],
        },
    });
    expect(d.observe(r, g, 2, true)).toEqual({
        kind: 'block',
        actor: 1,
        target: 2,
    });
    expect(d.observe(r, g, 3, true)).toBeNull();
});
test('a repeated public attack survives a round boundary but expires on a room change', () => {
    const r = room(),
        d = new CastDirector();
    d.observe(r, game(1, {}, 'answer'), 1, true);
    for (const i of [1, 2]) {
        const g = game(i, {}, 'answer');
        Object.assign(g, {
            bonuses: {
                launches: [
                    {
                        id: String(i),
                        kind: 'vampire',
                        at: i,
                        actorId: 1,
                        targetId: 2,
                    },
                ],
            },
        });
        expect(d.observe(r, g, i, true)?.kind).toBe('attack');
        if (i === 1) d.observe(r, game(1, {}), 1, true);
    }
    expect(d.rival(2)).toBe(1);
    d.observe({ ...r, code: 'OTHER' }, null, 5, true);
    expect(d.rival(2)).toBeUndefined();
});
