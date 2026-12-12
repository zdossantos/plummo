import { expect, test } from 'bun:test';
import { presenterExpression } from '../../resources/js/lib/presenterExpression';

test('each family keeps its expression and gesture across both French batches', () => {
    const families = [
        ['warm', 'hello', 1, 151],
        ['warm', 'wiggle', 11, 166],
        ['focused', 'boing', 21, 186],
        ['curious', 'wiggle', 31, 201, 581],
        ['curious', 'boing', 46, 211],
        ['focused', 'stretch', 71, 306],
        ['surprised', 'answer', 81, 331],
        ['playful', 'points', 96, 386],
        ['surprised', 'boing', 111, 431],
        ['proud', 'podium', 121, 481],
        ['playful', 'resume', 136, 511],
        ['playful', 'wiggle', 146, 531, 596],
    ] as const;
    const starts = families
        .flatMap(([face, motion, ...ids]) =>
            ids.map((id) => ({ id, face, motion })),
        )
        .sort((a, b) => a.id - b.id);
    for (let n = 1; n <= 600; n++) {
        const expected = starts.filter((start) => start.id <= n).pop()!;
        expect(presenterExpression('FR' + String(n).padStart(3, '0'))).toEqual({
            face: expected.face,
            motion: expected.motion,
        });
    }
});
test('unknown or absent cues stay neutral', () => {
    for (const id of [null, '', 'FR000', 'FR601', 'FR1', 'EN121', 'FR121x']) {
        expect(presenterExpression(id)).toEqual({
            face: 'neutral',
            motion: 'idle',
        });
    }
});
