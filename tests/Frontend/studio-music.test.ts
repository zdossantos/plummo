import { expect, test } from 'bun:test';
import { Soundscape } from '../../resources/js/lib/soundscape';
import { studioScore } from '../../resources/js/lib/studio-audio';

test('the eight-second countdown accelerates and leaves room for the reveal', () => {
    const score = [8, 5, 3, 1].map(studioScore);
    expect(score.map((notes) => notes.length)).toEqual([1, 2, 3, 4]);
    for (const notes of score) {
        expect(
            notes.every((note) => note.at >= 0 && note.at + note.duration < 1),
        ).toBe(true);
    }
    expect(studioScore(0)).toEqual([]);
    expect(studioScore(9)).toEqual([]);
});

test('each stage has its own motif derived from the theme', () => {
    const motifs = (['opening', 'game', 'reveal', 'podium'] as const).map(
        (cue) => studioScore(cue).map((note) => note.midi),
    );
    expect(new Set(motifs.map((m) => m.join())).size).toBe(4);
    for (const motif of motifs) expect(motif).toContain(72);
});

test('ducking cancels ringing notes, stops new cues and never replays them', () => {
    const original = globalThis.AudioContext;
    let starts = 0;
    let fades = 0;
    const gainTargets: number[] = [];
    class Context {
        currentTime = 0;
        state = 'running';
        destination = {};
        createGain() {
            return {
                gain: {
                    value: 1,
                    setValueAtTime() {},
                    cancelScheduledValues() {},
                    setTargetAtTime(v: number) {
                        gainTargets.push(v);
                        if (v === 0) fades++;
                    },
                    linearRampToValueAtTime() {},
                    exponentialRampToValueAtTime() {},
                },
                connect() {
                    return this;
                },
                disconnect() {},
            };
        }
        createOscillator() {
            return {
                frequency: { value: 0 },
                connect: (output: GainNode) => output,
                start() {
                    starts++;
                },
                stop() {},
                disconnect() {},
            };
        }
        close() {}
    }
    globalThis.AudioContext = Context as unknown as typeof AudioContext;
    try {
        const sound = new Soundscape();
        sound.setVolume(0.6, false);
        sound.studio('game');
        // A temporary reduction of the background loop must release without a timer.
        expect(gainTargets.slice(-2)).toEqual([0.4, 1]);
        const first = starts;
        expect(first).toBeGreaterThan(0);
        sound.setVolume(0.6, true);
        expect(fades).toBeGreaterThan(0);
        sound.studio('reveal');
        sound.setVolume(0.6, false);
        expect(starts).toBe(first);
        sound.studio(2);
        expect(starts).toBeGreaterThan(first);
        const second = starts;
        sound.setVolume(0, false);
        sound.studio(1);
        sound.close();
        expect(starts).toBe(second);
    } finally {
        globalThis.AudioContext = original;
    }
});
