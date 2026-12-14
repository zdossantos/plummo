import { expect, test } from 'bun:test';
import { castPhrase, nextTake } from '../../resources/js/lib/cast-audio';

test('three takes before a repeat, even across cycles', () => {
    const next = nextTake();
    const sequence = Array.from({ length: 12 }, () => next('love'));
    for (let i = 0; i < 12; i += 3)
        expect(new Set(sequence.slice(i, i + 3)).size).toBe(3);
    for (let i = 1; i < 12; i++) expect(sequence[i]).not.toBe(sequence[i - 1]);
});

test('each personality has distinct short nonverbal reactions', () => {
    for (const trait of [undefined, 'joker', 'shy', 'star'] as const) {
        const phrases = new Set<string>();
        for (const kind of [
            'love',
            'dance',
            'five',
            'jump',
            'confused',
            'cheer',
            'link',
            'cry',
            'welcome',
            'laugh',
        ]) {
            for (let i = 0; i < 3; i++) {
                const phrase = castPhrase(kind, trait, i);
                expect(
                    phrase.every(
                        (n) =>
                            n.start + n.duration < 0.7 &&
                            n.from > 150 &&
                            n.to < 2000,
                    ),
                ).toBe(true);
                phrases.add(JSON.stringify(phrase));
            }
        }
        expect(phrases.size).toBe(30);
    }
});
