import { expect, test } from 'bun:test';
import { cue, ready, mode, stageFocus } from '../../resources/js/lib/theatre';
import type { RoomState, GameState } from '../../resources/js/types/rooms';
const room = {
    code: 'ABC',
    chiefId: 1,
    gameSetup: { type: 'quiz' },
    setupRevision: 1,
    players: [1, 2].map((id) => ({ id, status: 'connected', ready: false })),
} as RoomState;
const lobby = { room, game: null };
const solo = { ...lobby, room: { ...room, players: room.players.slice(0, 1) } };
const prepared = {
    ...lobby,
    room: {
        ...room,
        players: room.players.map((p) => ({ ...p, ready: true })),
    },
};
test('stable baseline, grouped arrivals and confirmed departures only', () => {
    expect(cue(undefined, lobby)).toBeNull();
    expect(cue(lobby, lobby)).toBeNull();
    expect(cue(solo, lobby)).toBe('enter');
    const offline = {
        ...lobby,
        room: {
            ...room,
            players: room.players.map((p) => ({
                ...p,
                status: 'disconnected' as const,
            })),
        },
    };
    expect(cue(lobby, offline)).toBeNull();
    expect(cue(offline, lobby)).toBeNull();
    expect(cue(lobby, solo)).toBe('leave');
});
test('ready follows current guests and preparation', () => {
    expect(ready(prepared.room, prepared.room.players[0])).toBe(false);
    expect(cue(lobby, prepared)).toBe('ready');
    expect(
        cue(lobby, {
            ...prepared,
            room: { ...prepared.room, setupRevision: 2 },
        }),
    ).toBeNull();
    expect(
        ready(
            {
                ...room,
                party: { phase: 'ready', ready: [2] } as RoomState['party'],
            },
            room.players[1],
        ),
    ).toBe(true);
    expect(mode(lobby)).toBe('forest');
});
const quiz = (phase: string, answers?: Record<number, number>) => ({
    room,
    game: {
        id: 5,
        type: 'quiz',
        phase,
        round: { number: 1, correct: 1, answers },
    } as GameState,
});
test('only react to complete success or zero hits at live public reveal', () => {
    const before = quiz('answer'),
        win = quiz('reveal', { 1: 1, 2: 1 });
    expect(cue(before, win)).toBe('perfect');
    expect(cue(before, quiz('reveal', { 1: 0 }))).toBe('miss');
    for (const answers of [{}, { 1: 1 }, { 1: 0, 2: 1 }, undefined])
        expect(cue(before, quiz('reveal', answers))).toBeNull();
    expect(cue(win, win)).toBeNull();
    expect(cue(quiz('resuming'), win)).toBeNull();
    expect(cue(win, quiz('results'))).toBe('podium');
});
test('a different room, another round and a pause cancel effects', () => {
    const win = quiz('reveal', { 1: 1, 2: 1 });
    expect(
        cue(quiz('answer'), { ...win, room: { ...room, code: 'DEF' } }),
    ).toBeNull();
    expect(cue(quiz('paused'), win)).toBeNull();
    win.game.round.number = 2;
    expect(cue(quiz('answer'), win)).toBeNull();
    expect(cue(quiz('answer'), quiz('answer', { 1: 1, 2: 1 }))).toBeNull();
});
test('a collective result cannot be inferred with missing or extra participants', () => {
    const reveal = quiz('reveal', { 1: 1, 2: 1, 3: 1 });
    expect(cue(quiz('answer'), reveal)).toBeNull();
    expect(
        cue(quiz('answer'), { ...quiz('reveal', { 1: 1 }), room: solo.room }),
    ).toBeNull();
});
test('souvenirs are scoped to the current lobby and leave with its data', () => {
    const encore = {
        ...lobby,
        room: {
            ...room,
            memories: {
                recap: { games: 2, rounds: 10, leadChanges: 0, duel: null },
            },
        },
    };
    expect(mode(encore)).toBe('encore');
    expect(mode({ ...encore, game: quiz('answer').game })).toBe('quiz');
    expect(mode(lobby)).toBe('forest');
});

test('mechanical cues follow public answers, speakers and verdicts only', () => {
    const quiz = {
        type: 'quiz',
        phase: 'answer',
        round: { correct: 2 },
    } as GameState;
    expect(stageFocus(quiz)).toBe(-1);
    expect(stageFocus({ ...quiz, phase: 'reveal' } as GameState)).toBe(2);
    const trial = {
        type: 'tribunal',
        phase: 'speaking_second',
        round: { speakerId: 7, advocates: [2, 7], counts: [4, 1] },
    } as GameState;
    expect(stageFocus(trial)).toBe(1);
    expect(stageFocus({ ...trial, phase: 'voting' } as GameState)).toBe(-1);
    expect(stageFocus({ ...trial, phase: 'reveal' } as GameState)).toBe(0);
    expect(
        stageFocus({
            type: 'tribunal',
            phase: 'reveal',
            round: { counts: [2, 2] },
        } as GameState),
    ).toBe(-1);
});
