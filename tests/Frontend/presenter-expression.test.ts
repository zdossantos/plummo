import { expect, test } from 'bun:test';
import { presenterExpression } from '../../resources/js/lib/presenterExpression';

test('each family keeps its expression and gesture across both French batches', () => {
    const families = [
        ['warm', 'hello', 1, 151, 601],
        ['warm', 'wiggle', 11, 166],
        ['focused', 'boing', 21, 186, 605],
        ['curious', 'wiggle', 701, 31, 201, 581, 651],
        ['curious', 'boing', 46, 211],
        ['focused', 'stretch', 71, 306],
        ['surprised', 'answer', 712, 81, 331, 670],
        ['playful', 'points', 736, 96, 386, 626],
        ['surprised', 'boing', 112, 116, 119, 431, 438, 461],
        ['rivalry', 'stretch', 716, 115, 436],
        ['comeback', 'points', 111, 117, 453, 477],
        ['proud', 'podium', 756, 728, 121, 481, 645, 697],
        ['playful', 'resume', 762, 136, 511],
        ['playful', 'wiggle', 744, 146, 531, 596, 676],
    ] as const;
    const starts = families
        .flatMap(([face, motion, ...ids]) =>
            ids.map((id) => ({ id, face, motion })),
        )
        .sort((a, b) => a.id - b.id);
    for (let n = 1; n <= 770; n++) {
        const expected = starts.filter((start) => start.id <= n).pop()!;
        expect(presenterExpression('FR' + String(n).padStart(3, '0'))).toEqual({
            face: expected.face,
            motion: expected.motion,
        });
    }
});
test('unknown or absent cues stay neutral', () => {
    for (const id of [null, '', 'FR000', 'FR771', 'FR1', 'EN121', 'FR121x']) {
        expect(presenterExpression(id)).toEqual({
            face: 'neutral',
            motion: 'idle',
        });
    }
});

test('a narrow duel and a last-to-first comeback have distinct faces', () => {
    expect(presenterExpression('FR436').face).toBe('rivalry');
    expect(presenterExpression('FR459').face).toBe('comeback');
});
