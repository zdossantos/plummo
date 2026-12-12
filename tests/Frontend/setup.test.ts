import { expect, test } from 'bun:test';
import {
    setupKey,
    stockIssue,
    estimatedMinutes,
    requiredContents,
    setupSelection,
    gameModes,
    orderedModes,
} from '../../resources/js/lib/setup';
import type { GameType } from '../../resources/js/types/rooms';

test('blind audio readiness is independent of catalogue size', () => {
    expect(stockIssue('blind_test', 20, 100, 10)).toBeNull();
    expect(stockIssue('blind_test', 7, 100, 10)).toBe('blind_catalogue_small');
    expect(stockIssue('quiz', null, 2, 5)).toBe('contents_exhausted');
});
test('reordering packs preserves confirmations but changing duration requires approval', () => {
    const setup = {
        type: 'quiz' as const,
        packs: [2, 1],
        rounds: 5,
        duration: 30,
        bonuses: false,
        allow_repeats: false,
    };
    expect(setupKey(setup)).toBe(setupKey({ ...setup, packs: [1, 2] }));
    expect(setupKey(setup)).not.toBe(setupKey({ ...setup, duration: 40 }));
});

test('a pack setting never leaks to modes without catalogue content', () => {
    for (const type of ['connection', 'confession', 'chain'] as const) {
        expect(setupSelection(type, [4], true, [])).toEqual({
            packs: [],
            allow_repeats: false,
        });
    }
    expect(setupSelection('quiz', [4], true, [])).toEqual({
        packs: [4],
        allow_repeats: true,
    });
    expect(setupSelection('mini_games', [4], true, ['cups'])).toEqual({
        trials: ['cups'],
    });
});
test('stock follows actual rotations, recovery and drawing choices', () => {
    expect(requiredContents('drawing', 4, 2, false)).toBe(24);
    expect(requiredContents('drawing', 4, 2, true)).toBe(3);
    for (const type of ['tribunal', 'affinity'] as const) {
        expect(requiredContents(type, 4, 2, false)).toBe(8);
        expect(requiredContents(type, 4, 2, true)).toBe(1);
    }
    expect(requiredContents('phrase', 4, 2, false)).toBe(2);
    expect(requiredContents('quiz', 4, 5, true)).toBe(1);
});
test('estimates account for player rotations and intermissions in every default mode', () => {
    const expected: Record<GameType, number> = {
        quiz: 3,
        blind_test: 6,
        drawing: 8,
        phrase: 3,
        mini_games: 9,
        tribunal: 6,
        bluff: 9,
        social: 2,
        affinity: 3,
        impostor: 5,
        connection: 3,
        confession: 2,
        chain: 3,
    };
    for (const type of Object.keys(expected) as GameType[]) {
        const { rounds, duration } = gameModes[type];
        expect(estimatedMinutes({ type, rounds, duration }, 4)).toBe(
            expected[type],
        );
    }
});

test('the chosen mode stays first and all playable options precede unavailable games', () => {
    for (let players = 1; players <= 8; players++) {
        const modes = orderedModes('quiz', players);
        expect(modes[0]).toBe('quiz');
        expect(new Set(modes).size).toBe(13);
        const firstLocked = modes.findIndex(
            (type) => gameModes[type].minimum > players,
        );
        if (firstLocked !== -1)
            expect(
                modes
                    .slice(firstLocked)
                    .every((type) => gameModes[type].minimum > players),
            ).toBe(true);
    }
    expect(orderedModes('blind_test', 1).slice(0, 3)).toEqual([
        'blind_test',
        'quiz',
        'mini_games',
    ]);
});
