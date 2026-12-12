import { expect, test } from 'bun:test';
import { frenchMouth, speechClock } from '../../resources/js/lib/presenterMouth';

test('closed consonants, rounded vowels and spread vowels follow the spoken line', () => {
    const shape = frenchMouth('Mou, ma, mi !');
    expect(shape(0, 1).height).toBeLessThan(0.25);
    expect(shape(0.22, 1).width).toBeLessThan(0.8);
    expect(shape(0.55, 1).height).toBeGreaterThan(1);
    expect(shape(0.95, 1).width).toBeGreaterThan(1);
    expect(shape(1, 1)).toEqual(shape(0.95, 1));
});
test('multi-letter vowels, accents, silent e and unknown text preserve a usable shape', () => {
    expect(frenchMouth('eau')(0.99, 1)).toEqual(frenchMouth('ô')(0, 1));
    expect(frenchMouth('vie')(0.99, 1)).toEqual(frenchMouth('i')(0, 1));
    expect(frenchMouth('…')(0.5, 1).height).toBeGreaterThan(0.5);
});
test('jaw follows sound pressure and closes at a pause regardless of the written vowel', () => {
    const shape = frenchMouth('ah');
    expect(shape(0, 0.3).height).toBeLessThan(shape(0, 1).height);
    expect(shape(0, 0)).toEqual(frenchMouth('ou')(0, 0));
});
test('audio clock ignores silent lead-in, pauses and trailing silence', () => {
    const pcm = new Float32Array(1000);
    pcm.fill(0.25, 100, 300);
    pcm.fill(-0.3, 600, 800);
    const clock = speechClock(pcm, 1000);
    expect(clock(0.08)).toBe(0);
    expect(clock(0.2)).toBeCloseTo(0.25);
    expect(clock(0.5)).toBeCloseTo(0.5);
    expect(clock(0.7)).toBeCloseTo(0.75);
    expect(clock(1.1)).toBe(1);
    expect(speechClock(new Float32Array(1000), 1000)(0.5)).toBe(0);
});
