import type { StudioCue } from './studio';

type Note = { midi: number; at: number; duration: number; velocity: number };

// Syncopated answers to the C–E–G marimba figure in the 104 BPM room theme.
// Offsets are in sixteenth notes. The clock uses seconds instead of beats.
const motifs: Record<StudioCue, number[][]> = {
    opening: [
        [60, 0],
        [72, 0],
        [76, 1.5],
        [79, 3],
        [74, 5],
        [76, 6],
        [84, 6],
    ],
    game: [
        [67, 0],
        [72, 1],
        [76, 1.5],
        [79, 3],
    ],
    reveal: [
        [79, 0],
        [76, 1],
        [72, 2.5],
        [60, 2.5],
    ],
    podium: [
        [60, 0],
        [72, 0],
        [76, 1],
        [79, 2],
        [81, 3.5],
        [79, 5],
        [84, 5],
        [64, 5],
    ],
};

export function studioScore(cue: StudioCue | number): Note[] {
    if (typeof cue !== 'number')
        return motifs[cue].map(([midi, step]) => ({
            midi,
            at: (step * 60) / (104 * 4),
            duration: midi >= 79 ? 0.5 : 0.36,
            velocity: midi < 67 ? 0.26 : 0.34,
        }));
    if (!Number.isInteger(cue) || cue < 1 || cue > 8) return [];
    // A soft low pulse becomes a rising broken chord. The last beat stops
    // short of the deadline, leaving a breath before the reveal.
    const count = cue > 5 ? 1 : cue > 3 ? 2 : cue > 1 ? 3 : 4;
    const root = [55, 55, 57, 57, 60, 62, 64, 67][8 - cue];
    return [0, 7, 12, 7].slice(0, count).map((interval, index) => ({
        midi: root + interval,
        at: index * (count === 4 ? 0.19 : count === 3 ? 0.3 : 0.5),
        duration: count > 2 ? 0.21 : 0.32,
        velocity: (index === 0 ? 0.4 : 0.25) * (1 - (cue - 1) * 0.065),
    }));
}

export function studioSound(
    context: AudioContext,
    output: GainNode,
    cue: StudioCue | number,
) {
    const start = context.currentTime;
    for (const { midi, at, duration, velocity } of studioScore(cue)) {
        const t = start + at;
        const frequency = 440 * 2 ** ((midi - 69) / 12);
        // Wooden attack: the third partial dies before the round fundamental.
        for (const harmonic of [1, 3]) {
            const oscillator = context.createOscillator();
            const level = context.createGain();
            const end = t + (harmonic === 1 ? duration : 0.085);
            oscillator.type = 'sine';
            oscillator.frequency.value = frequency * harmonic;
            level.gain.setValueAtTime(0, t);
            level.gain.linearRampToValueAtTime(
                velocity * (harmonic === 1 ? 1 : 0.23),
                t + 0.006,
            );
            level.gain.exponentialRampToValueAtTime(0.0001, end);
            oscillator.connect(level).connect(output);
            oscillator.start(t);
            oscillator.stop(end + 0.005);
        }
    }
    if (cue !== 'podium') return;
    // A small crowd of overlapping claps with a fast exponential decay.
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * 1.35), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < 64; i++) {
        const offset = Math.floor(Math.random() * 1.2 * rate);
        const amplitude = 0.34 * (1 - offset / (1.45 * rate));
        for (let j = 0; j < rate * 0.09; j++) {
            data[offset + j] +=
                (Math.random() * 2 - 1) *
                amplitude *
                Math.exp((-52 * j) / rate);
        }
    }
    const crowd = context.createBufferSource();
    crowd.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1300;
    crowd.connect(filter).connect(output);
    crowd.start(start + 0.64);
}
