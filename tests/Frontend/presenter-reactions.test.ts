import { expect, test } from 'bun:test';
import {
    parseManifest,
    PresenterHistory,
} from '../../resources/js/lib/presenterPlayback';
import { presenterExpression } from '../../resources/js/lib/presenterExpression';
const clip = { text: '[Rire]', durationMs: 1800 };
const pack = parseManifest({
    FR771A: clip,
    FR771B: clip,
    FR772A: clip,
    FR772B: clip,
    FR800B: clip,
    FR001A: clip,
    FR801A: clip,
});
const event = (key: string, windowMs = 5000) => [
    { key, ids: ['FR746', 'FR747'], windowMs },
];
test('only approved reaction takes are playable and animated', () => {
    expect(Object.keys(pack)).toEqual(['FR771A', 'FR772A', 'FR772B', 'FR800B']);
    expect(presenterExpression('FR771A').face).toBe('playful');
    expect(presenterExpression('FR772B')).toEqual(
        presenterExpression('FR772A'),
    );
    expect(presenterExpression('FR771B').face).toBe('neutral');
});
test('a collective laugh can use either take without repeating the same reaction', () => {
    const h = new PresenterHistory();
    expect(
        h.select(event('a'), pack, 'normal', 0, 'friendly', () => 0.99)?.id,
    ).toBe('FR772B');
    h.played('FR772B', 0, 1800);
    expect(h.select(event('b'), pack, 'normal', 15000)).toBeNull();
    expect(
        h.select(event('c'), pack, 'normal', 22000, 'friendly', () => 0.99)?.id,
    ).toBe('FR771A');
});
test('reactions never replace a welcome, bypass silence or outlive the scene', () => {
    for (const level of ['off', 'quiet'] as const)
        expect(
            new PresenterHistory().select(event('e'), pack, level, 0),
        ).toBeNull();
    expect(
        new PresenterHistory().select(event('e', 1900), pack, 'wild', 0),
    ).toBeNull();
    expect(
        new PresenterHistory().select(
            [{ key: 'welcome', ids: ['FR001'], windowMs: 5000 }],
            pack,
            'wild',
            0,
        ),
    ).toBeNull();
});
