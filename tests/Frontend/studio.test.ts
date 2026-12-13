import { expect, test } from 'bun:test';
import {
    studioCue,
    suspenseBeat,
    podiumDelay,
} from '../../resources/js/lib/studio';
import type { GameState, PartyState } from '../../resources/js/types/rooms';

const quiz = {
    id: 8,
    type: 'quiz',
    phase: 'answer',
    deadline: 42,
    round: { number: 1 },
} as GameState;
const party = { id: 'one', phase: 'ready', mode: 'express' } as PartyState;
test('silent on initial snapshot, repeated updates and reconnect', () => {
    expect(studioCue(null, quiz, undefined)).toBeNull();
    expect(studioCue(null, quiz, { game: { ...quiz } })).toBeNull();
    expect(studioCue(null, { ...quiz, phase: 'reveal' }, undefined)).toBeNull();
    expect(studioCue(party, null, { party })).toBeNull();
    expect(
        studioCue(null, quiz, { game: { ...quiz, phase: 'resuming' } }),
    ).toBeNull();
});
test('opens a programme, introduces a game, celebrates reveal and podium once', () => {
    expect(studioCue(party, null, {})).toBe('opening');
    expect(studioCue(null, quiz, {})).toBe('game');
    const reveal = { ...quiz, phase: 'reveal' } as GameState;
    expect(studioCue(null, reveal, { game: quiz })).toBe('reveal');
    expect(
        studioCue(null, { ...quiz, phase: 'results' }, { game: reveal }),
    ).toBe('podium');
    expect(studioCue({ ...party, phase: 'awards' }, null, { party })).toBe(
        'podium',
    );
});
test('beats track the clock and spare blind tests and pauses', () => {
    expect(
        [33, 34, 38, 39, 40, 41, 42].map((now) => suspenseBeat(quiz, now)),
    ).toEqual([0, 8, 4, 3, 2, 1, 0]);
    expect(suspenseBeat({ ...quiz, type: 'blind_test' } as GameState, 41)).toBe(
        0,
    );
    expect(suspenseBeat({ ...quiz, phase: 'paused' }, 41)).toBe(0);
});
test('ties enter together and the best rank enters last', () => {
    expect([1, 1, 3].map(podiumDelay)).toEqual([640, 640, 0]);
    expect([1, 2, 3, 4].map(podiumDelay)).toEqual([640, 320, 0, 0]);
});

test('a hidden or frozen clock never gives away the countdown', () => {
    for (const bonuses of [
        { effects: [{ kind: 'watch' }] },
        { clock: { frozenValue: 13 } },
    ])
        expect(suspenseBeat({ ...quiz, bonuses } as GameState, 40)).toBe(0);
});
