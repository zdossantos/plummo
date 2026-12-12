// Estimate articulation from French spelling. A vowel occupies two beats,
// a short lip closure one. The audio envelope supplies the actual opening.
export type Mouth = { width: number; height: number };
export const closedMouth: Mouth = { width: 0.94, height: 0.18 };
const rounded = { width: 0.61, height: 1.08 };
const spread = { width: 1.17, height: 0.72 };
const open = { width: 1, height: 1.34 };
const neutral = { width: 1, height: 1 };

export function frenchMouth(text: string) {
    const beats: Mouth[] = [];
    const phrase = text
        .toLowerCase()
        .normalize('NFC')
        .replace(/([a-zéèêûî])es?(?![a-zà-ÿ])/g, '$1');
    const sounds = phrase.match(
        /eau|au|ou|eu|œu|oi|ai|ei|an|en|on|in|[bmp]+|[aàâeéèêëiîïyoôuûùü]/g,
    );
    for (const sound of sounds ?? []) {
        if (/^[bmp]/.test(sound)) {
            beats.push(closedMouth);
            continue;
        }
        const shape = /^(ou|au|eau|eu|œu|on|[oôuûùü])$/.test(sound)
            ? rounded
            : /^(ai|ei|in|[iîïyéèêë])$/.test(sound)
              ? spread
              : sound === 'e'
                ? neutral
                : open;
        beats.push(sound === 'oi' ? rounded : shape, shape);
    }
    return (progress: number, amplitude: number): Mouth => {
        if (amplitude <= 0) return closedMouth;
        const index = Math.min(
            beats.length - 1,
            Math.floor(progress * beats.length),
        );
        const shape = beats[index] ?? neutral;
        if (shape === closedMouth) return closedMouth;
        return {
            width: shape.width,
            height: 0.25 + (shape.height - 0.25) * amplitude,
        };
    };
}

// Count voiced 20 ms frames once per decoded clip. Looking up an absolute
// audio time keeps long pauses and dropped animation frames from adding drift.
export function speechClock(samples: Float32Array, sampleRate: number) {
    const stride = Math.max(1, Math.round(sampleRate * 0.02));
    const frames = Math.ceil(samples.length / stride);
    const voiced = new Uint32Array(frames + 1);
    for (let frame = 0; frame < frames; frame++) {
        const start = frame * stride;
        const end = Math.min(start + stride, samples.length);
        let energy = 0;
        for (let i = start; i < end; i++) energy += samples[i] ** 2;
        voiced[frame + 1] =
            voiced[frame] + Number(energy > (end - start) * 0.02 ** 2);
    }
    return (seconds: number) => {
        const frame = Math.min(
            frames,
            Math.max(0, Math.round((seconds * sampleRate) / stride)),
        );
        return voiced[frame] / (voiced[frames] || 1);
    };
}
