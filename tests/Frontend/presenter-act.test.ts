import { expect, test } from 'bun:test';
import { reaction, direction } from '../../resources/js/lib/presenterAct';
import type { GameState, RoomState } from '../../resources/js/types/rooms';

const room = {
    players: [
        { id: 12, status: 'connected' },
        { id: 18, status: 'connected' },
    ],
} as RoomState;
const lobby = { room, game: null };
const quiz = {
    id: 8,
    type: 'quiz',
    phase: 'answer',
    round: { number: 1 },
} as GameState;
const reveal = (answers: Record<number, number>) => ({
    room,
    game: {
        ...quiz,
        phase: 'reveal',
        round: { number: 1, correct: 1, answers },
    } as GameState,
});
test('acknowledges a new arrival once without greeting a reconnect', () => {
    expect(reaction(undefined, lobby)).toBeNull();
    expect(reaction(lobby, lobby)).toBeNull();
    expect(
        reaction(
            {
                room: { ...room, players: room.players.slice(0, 1) },
                game: null,
            },
            lobby,
        ),
    ).toEqual({ act: 'peek', player: 18 });
    expect(direction(130, 20)).toBe('left');
    expect(direction(40, 50)).toBe('center');
    expect(direction(110, 510)).toBe('right');
});
test('reacts to the public reveal only, including a sole winner', () => {
    const before = { room, game: quiz };
    expect(reaction(before, reveal({ 12: 2, 18: 0 }))).toEqual({
        act: 'cover',
    });
    expect(reaction(before, reveal({ 12: 0, 18: 1 }))).toEqual({
        act: 'cheer',
        player: 18,
    });
    expect(reaction(before, reveal({}))).toBeNull();
    expect(reaction(reveal({ 12: 1 }), reveal({ 12: 1 }))).toBeNull();
    expect(
        reaction(
            { ...before, game: { ...quiz, phase: 'resuming' } },
            reveal({ 12: 1 }),
        ),
    ).toBeNull();
    expect(reaction(undefined, reveal({ 12: 1 }))).toBeNull();
});
test('rare popcorn at the start of voting, never during a blind test', () => {
    const vote = {
        room,
        game: { ...quiz, type: 'tribunal', phase: 'voting' } as GameState,
    };
    const before = {
        room,
        game: { ...vote.game, phase: 'speaking_second' } as GameState,
    };
    expect(reaction(before, vote, 0.01)).toEqual({ act: 'popcorn' });
    expect(reaction(before, vote, 0.9)).toBeNull();
    const blind = { ...quiz, type: 'blind_test' } as GameState;
    expect(
        reaction(
            { room, game: blind },
            { room, game: { ...blind, phase: 'reveal' } as GameState },
        ),
    ).toBeNull();
});
import { afterImpact } from '../../resources/js/lib/presenterAct';
test('the bandage is reserved for occasional direct impacts', () => {
    const hit = { id: 'a', at: 10, kind: 'bolt', actorId: 18 } as const;
    expect(afterImpact([hit], 0.1)).toEqual({ act: 'bandage', player: 18 });
    expect(afterImpact([{ ...hit, deflected: true }], 0)).toBeNull();
    expect(afterImpact([hit], 0.7)).toBeNull();
});
