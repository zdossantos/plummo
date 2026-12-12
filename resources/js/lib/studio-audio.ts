import type { StudioCue } from './studio';

// Short original stings. All nodes go through the existing effects gain so that
// muting and voice ducking also apply to notes already scheduled.
export function studioSound(
    context: AudioContext,
    output: GainNode,
    cue: StudioCue | number,
) {
    const start = context.currentTime;
    const notes =
        typeof cue === 'number'
            ? [cue === 3 ? 220 : cue === 2 ? 277 : 330]
            : {
                  opening: [392, 523, 659, 784, 1047],
                  game: [523, 784],
                  reveal: [659, 988],
                  podium: [392, 494, 587, 784, 988],
              }[cue];
    notes.forEach((hz, index) => {
        const t = start + index * 0.13;
        const oscillator = context.createOscillator();
        const level = context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.value = hz;
        level.gain.setValueAtTime(0, t);
        level.gain.linearRampToValueAtTime(0.42, t + 0.012);
        level.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
        oscillator.connect(level).connect(output);
        oscillator.start(t);
        oscillator.stop(t + 0.32);
    });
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
