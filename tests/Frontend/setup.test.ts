import { expect, test } from 'bun:test';
import { stockIssue, setupKey } from '../../resources/js/lib/setup';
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
