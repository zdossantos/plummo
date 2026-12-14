import { expect, test } from 'bun:test';
import {
    moodFor,
    expressionFor,
    gesturesFor,
} from '../../resources/js/lib/plummo-expression';
import type { ChoiceGame } from '../../resources/js/types/rooms';

const game = (
    phase: ChoiceGame['phase'],
    awards: Record<number, number> = { 1: 90, 2: 0 },
) => ({ phase, round: { awards } }) as ChoiceGame;
test('the public phase protects answers until reveal and ignores spectators', () => {
    expect(moodFor(game('answer'), 1, 'connected')).toBe('focus');
    expect(moodFor(game('answer'), 2, 'connected')).toBe('focus');
    expect(moodFor(game('reveal'), 1, 'connected')).toBe('win');
    expect(moodFor(game('reveal'), 2, 'connected')).toBe('miss');
    expect(moodFor(game('reveal'), 3, 'waiting')).toBe('rest');
    expect(moodFor(game('reveal', {}), 1, 'connected')).toBe('neutral');
    expect(moodFor(game('paused'), 1, 'connected')).toBe('rest');
    expect(moodFor(null, 1, 'connected')).toBe('neutral');
});
test('personality changes smiles, celebrations and spontaneous gestures', () => {
    const cast = [undefined, 'shy', 'joker', 'star'] as const;
    for (const mood of ['neutral', 'win'] as const)
        expect(
            new Set(cast.map((p) => expressionFor(mood, p, 'idle'))).size,
        ).toBe(4);
    for (const p of cast) {
        expect(gesturesFor(p).length).toBeGreaterThan(1);
        expect(expressionFor('rest', p, 'points')).toBe('sleep');
        expect(expressionFor('miss', p, 'answer')).toBe(
            expressionFor('miss', p, 'idle'),
        );
        expect(expressionFor('focus', p, 'answer')).toBe('proud');
        expect(expressionFor('win', p, 'answer')).toBe(
            expressionFor('win', p, 'points'),
        );
    }
});
test('a miss keeps a different reaction for each temperament', () => {
    const cast = [undefined, 'shy', 'joker', 'star'] as const;
    expect(
        new Set(cast.map((p) => expressionFor('miss', p, 'idle'))).size,
    ).toBe(4);
});
