import { expect, test } from 'bun:test';
import { studioEvent } from '../../resources/js/lib/studio-events';
import type { RoomState, GameState } from '../../resources/js/types/rooms';
const room = { code: 'TEST', players: [] } as unknown as RoomState;
const frame = (phase: string, type = 'quiz', round = {}) => ({
    room,
    game: { id: 1, type, phase, round: { number: 1, ...round } } as GameState,
});
test('public verdicts take priority and never repeat', () => {
    const q = frame('answer');
    const hit = frame('reveal', 'quiz', { correct: 0, answers: { 1: 0 } });
    expect(studioEvent(hit, q)).toBe('correct');
    expect(studioEvent(hit, hit)).toBeNull();
    expect(
        studioEvent(
            frame('reveal', 'quiz', { correct: 1, answers: { 1: 0 } }),
            q,
        ),
    ).toBe('miss');
    expect(studioEvent(frame('answer', 'quiz', { number: 2 }), hit)).toBe(
        'round',
    );
    expect(
        studioEvent(frame('reveal', 'tribunal'), frame('voting', 'tribunal')),
    ).toBe('gavel');
    expect(
        studioEvent(
            frame('reveal', 'blind_test'),
            frame('answer', 'blind_test'),
        ),
    ).toBeNull();
    expect(studioEvent(hit, frame('resuming'))).toBeNull();
});
test('drawing follows new marks and discoveries, not snapshots or undo', () => {
    const blank = frame('drawing', 'drawing', { canvas: [] });
    const stroke = frame('drawing', 'drawing', { canvas: [{ id: 1 }] });
    expect(studioEvent(stroke, blank)).toBe('pencil');
    expect(studioEvent(blank, stroke)).toBeNull();
    expect(studioEvent(stroke, stroke)).toBeNull();
    expect(
        studioEvent(
            frame('drawing', 'drawing', {
                canvas: [{ id: 1 }, { id: 2 }],
                guesses: [{ playerId: 2, found: true }],
            }),
            stroke,
        ),
    ).toBe('found');
});
test('lobby reacts to arrivals and new messages, not their expiry', () => {
    const lobby = (players: unknown[]) => ({
        room: { ...room, players } as RoomState,
        game: null,
    });
    const player = { id: 1, status: 'connected' };
    const chat = lobby([{ ...player, chat: { expiresAt: 32 } }]);
    expect(studioEvent(lobby([player]), lobby([]))).toBe('join');
    expect(studioEvent(chat, lobby([player]))).toBe('chat');
    expect(studioEvent(lobby([player]), chat)).toBeNull();
});
test('programme, transitions and debate have distinct cues without signalling a live duel', () => {
    const lobby = { room, game: null };
    const programme = (phase: string, duel?: object) => ({
        room: {
            ...room,
            party: { id: 'p', phase, duel, ready: [] },
        } as RoomState,
        game: null,
    });
    expect(studioEvent(programme('wheel'), lobby)).toBe('wheel');
    expect(studioEvent(programme('ready'), lobby)).toBe('opening');
    expect(
        studioEvent(programme('break', { stage: 'play' }), lobby),
    ).toBeNull();
    expect(
        studioEvent(
            programme('break', { stage: 'result', twist: 'silent' }),
            lobby,
        ),
    ).toBeNull();
    expect(
        studioEvent(
            frame('speaking_second', 'tribunal'),
            frame('speaking_first', 'tribunal'),
        ),
    ).toBe('floor');
    expect(
        studioEvent(
            frame('voting', 'tribunal'),
            frame('speaking_second', 'tribunal'),
        ),
    ).toBe('vote');
    expect(
        studioEvent(
            frame('presenting', 'bluff', { index: 1 }),
            frame('presenting', 'bluff', { index: 0 }),
        ),
    ).toBe('page');
});
