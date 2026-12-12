import { expect, test } from 'bun:test';
import { restoreSnapshot } from '../../resources/js/lib/room-snapshot';
import type { GameState, RoomState } from '../../resources/js/types/rooms';

const previous = { code: 'PLANET', ranking: [{ id: 8 }] } as RoomState;
const game = { type: 'quiz', id: 42 } as GameState;
const delta = { room: { code: 'PLANET', occupied: 2 } as RoomState, me: null };

test('keeps unchanged blocks but accepts an explicit end of game', () => {
    const next = restoreSnapshot(delta, previous, game);
    expect(next.room.ranking).toBe(previous.ranking);
    expect(next.room.occupied).toBe(2);
    expect(next.game).toBe(game);
    expect(
        restoreSnapshot({ ...delta, game: null }, previous, game).game,
    ).toBeNull();
});

test('rejects a partial response without its original room', () => {
    expect(() => restoreSnapshot(delta, null, null)).toThrow();
    expect(() =>
        restoreSnapshot(delta, { ...previous, code: 'ANOTHER' }, game),
    ).toThrow();
});
