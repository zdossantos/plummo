import { expect, test } from 'bun:test';
import { PresenterHistory } from '../../resources/js/lib/presenterPlayback';
import texts from '../../lang/fr/presenter.json';
import variants from '../../resources/js/lib/presenterVariants.json';

test('770 unique lines and one anchor per historical variant', () => {
    const expected = Array.from(
        { length: 770 },
        (_, i) => 'FR' + String(i + 1).padStart(3, '0'),
    );
    expect(Object.keys(texts)).toEqual(expected);
    expect(new Set(Object.values(texts)).size).toBe(770);
    expect(Object.values(variants).flat().sort()).toEqual(
        expected.slice(150, 600),
    );
    expect(variants.memory).toEqual(expected.slice(440, 476));
});
const cue = (...ids: string[]) => ({ key: 'turn', ids, windowMs: 3000 });
const clip = { durationMs: 1400, text: 'test' };
test('memory has priority with a fallback to a fitting original or variant', () => {
    const events = [cue('FR441'), cue('FR001')];
    const pack = { FR151: clip, FR441: clip };
    expect(
        new PresenterHistory().select(events, pack, 'normal', 0, 'friendly')
            ?.id,
    ).toBe('FR441');
    expect(
        new PresenterHistory().select(
            events,
            { ...pack, FR441: { ...clip, durationMs: 3000 } },
            'normal',
            0,
            'friendly',
        )?.id,
    ).toBe('FR151');
});
test('teasing and rare lines respect stage and recent playback', () => {
    const h = new PresenterHistory();
    const pack = { FR189: clip, FR531: clip };
    expect(h.select([cue('FR021')], pack, 'normal', 0, 'welcome')).toBeNull();
    expect(
        new PresenterHistory().select(
            [cue('FR021')],
            pack,
            'normal',
            0,
            'teasing',
        )?.id,
    ).toBe('FR189');
    const events = [cue('FR010')];
    expect(
        new PresenterHistory().select(
            events,
            pack,
            'normal',
            0,
            'encore',
            () => 0,
        )?.id,
    ).toBe('FR531');
    expect(
        new PresenterHistory().select(
            events,
            pack,
            'normal',
            0,
            'encore',
            () => 0.5,
        ),
    ).toBeNull();
    h.played('FR146', 1);
    expect(
        h.select(
            [{ ...cue('FR010'), key: 'next' }],
            pack,
            'normal',
            90000,
            'encore',
            () => 0,
        ),
    ).toBeNull();
});

test('tone changes during play without losing a lone classic take', () => {
    const pack = { FR071: clip, FR075: clip };
    const choose = (
        stage: 'welcome' | 'friendly' | 'teasing',
        value: number,
        manifest: Record<string, typeof clip> = pack,
    ) =>
        new PresenterHistory().select(
            [cue('FR071', 'FR075')],
            manifest,
            'normal',
            1,
            stage,
            () => value,
        )?.id;
    expect(choose('welcome', 0)).toBe('FR075');
    expect(choose('friendly', 0)).toBe('FR071');
    expect(choose('teasing', 0.99)).toBe('FR071');
    expect(choose('welcome', 0, { FR071: clip })).toBe('FR071');
});
test('party awards favour the podium before a rematch suggestion', () => {
    const select = (ids: string[]) =>
        new PresenterHistory().select(
            [cue(...ids)],
            { FR511: clip, FR131: clip },
            'normal',
            0,
            'final',
            () => 0,
        )?.id;
    expect(select(['FR136', 'FR131'])).toBe('FR131');
    expect(select(['FR136'])).toBe('FR511');
});
