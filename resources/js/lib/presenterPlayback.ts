import {
    isReaction,
    reactionFamily,
    reactionTakes,
} from './presenterReactions';
import { speechClock } from './presenterMouth';
import type { Stage } from './presenterMemory';
import variants from './presenterVariants.json';
import type { PresenterEvent } from './presenterEvents';

export const cooldown = { quiet: 45000, normal: 18000, wild: 7500 };
export type PresenterLevel = 'off' | keyof typeof cooldown;
type Manifest = Record<string, { text: string; durationMs: number }>;
export const voiceFolder = '/audio/presenter/fr';

export function parseManifest(input: unknown): Manifest {
    const manifest: Manifest = {};
    if (!input || typeof input !== 'object') return manifest;
    for (const [id, clip] of Object.entries(input)) {
        if (
            (/^FR\d{3}$/.test(id) || isReaction(id)) &&
            typeof clip?.text === 'string' &&
            clip.text.trim() &&
            Number.isFinite(clip.durationMs) &&
            clip.durationMs > 0
        )
            manifest[id] = { text: clip.text, durationMs: clip.durationMs };
    }
    return manifest;
}

function readObject(raw?: string | null) {
    try {
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function readPreferences(raw?: string | null): {
    level: PresenterLevel;
    volume: number;
} {
    const settings = readObject(raw);
    return {
        level: ['off', 'quiet', 'normal', 'wild'].includes(settings?.level)
            ? settings.level
            : 'normal',
        volume:
            Number.isFinite(settings?.volume) &&
            settings.volume >= 0 &&
            settings.volume <= 1
                ? settings.volume
                : 1,
    };
}

// Leave some breathing room before the next cue. Never narrate a stale event.
export function fits(durationMs: number, windowMs: number, elapsedMs: number) {
    return elapsedMs <= 1200 && durationMs + elapsedMs + 150 <= windowMs;
}

const byAnchor: Record<string, string[]> = variants;
const rare = ['FR146', 'FR147', 'FR148', 'FR149', ...variants.rare];
const playful = new Set([
    'FR071',
    'FR083',
    'FR085',
    'FR087',
    'FR098',
    'FR113',
    'FR187',
]);
const cheeky = new Set(['FR189', 'FR190', 'FR191', 'FR197']);
const rematch = new Set([
    'FR136',
    'FR137',
    'FR139',
    'FR140',
    'FR141',
    ...variants.FR136,
]);

function forStage(lines: string[], stage: Stage) {
    if (stage === 'friendly') return lines.filter((id) => !cheeky.has(id));
    if (stage === 'welcome') {
        const safe = lines.filter((id) => !cheeky.has(id) && id !== 'FR187');
        const gentle = safe.filter((id) => !playful.has(id));
        return gentle.length ? gentle : safe;
    }
    if (stage === 'teasing') {
        const jokes = lines.filter((id) => playful.has(id) || cheeky.has(id));
        if (jokes.length) return jokes;
    }
    if (stage === 'final') {
        const awards = lines.filter((id) => !rematch.has(id));
        if (awards.length) return awards;
    }
    return lines;
}

export class PresenterHistory {
    private seen: string[] = [];
    private recent: string[] = [];
    private lastMs: number | null = null;

    constructor(raw?: string | null) {
        const saved = readObject(raw);
        if (Array.isArray(saved?.seen)) this.seen = saved.seen.slice(-100);
        if (Array.isArray(saved?.recent)) this.recent = saved.recent.slice(-10);
        if (Number.isFinite(saved?.lastMs)) this.lastMs = saved.lastMs;
    }
    played(id: string, now: number, durationMs = 0) {
        id = reactionFamily(id);
        this.lastMs = now + durationMs;
        this.recent = [id, ...this.recent.filter((it) => it !== id)].slice(
            0,
            10,
        );
    }

    select(
        events: PresenterEvent[],
        manifest: Manifest,
        level: PresenterLevel,
        now: number,
        stage: Stage = 'welcome',
        random: () => number = Math.random,
    ) {
        const fresh = events.filter((event) => !this.seen.includes(event.key));
        this.seen = this.seen
            .concat([...new Set(fresh.map((event) => event.key))])
            .slice(-100);
        if (
            level === 'off' ||
            (this.lastMs !== null && now - this.lastMs < cooldown[level])
        )
            return null;
        for (const { ids, windowMs } of fresh) {
            const playable = (id: string) =>
                manifest[id] &&
                reactionFamily(id) !== this.recent[0] &&
                fits(manifest[id].durationMs, windowMs, 0);
            let valid: string[] = [];
            if (
                stage === 'encore' &&
                ids.includes('FR010') &&
                !this.recent.some((id) => rare.includes(id)) &&
                random() < 0.08
            )
                valid = rare.filter(playable);
            if (!valid.length) {
                valid = ids
                    .flatMap((id) => [id, ...(byAnchor[id] ?? [])])
                    .filter(playable);
                valid = forStage(valid, stage);
                if (level !== 'quiet') {
                    const takes = reactionTakes(ids).filter(playable);
                    if (
                        takes.length &&
                        (!valid.length ||
                            random() < (level === 'wild' ? 0.45 : 0.25))
                    )
                        valid = takes;
                }
            }
            if (!valid.length) continue;
            const unused = valid.filter(
                (id) => !this.recent.includes(reactionFamily(id)),
            );
            const id = unused.length
                ? unused[Math.floor(random() * unused.length)]
                : valid.reduce((a, b) =>
                      this.recent.indexOf(reactionFamily(a)) >
                      this.recent.indexOf(reactionFamily(b))
                          ? a
                          : b,
                  );
            return { id, windowMs, text: manifest[id].text };
        }
        return null;
    }
}

// RMS over ~45 ms at 44.1 kHz. A click or low-level encoding noise
// should not pull the jaw open. Measure before the user's volume control.
export function jawOpening(samples: Uint8Array) {
    let energy = 0;
    for (const n of samples) energy += (n - 128) ** 2;
    const rms = Math.sqrt(energy / samples.length);
    return Math.max(0, Math.min(1, (rms - 3) / 20));
}

// A single, cancellable track. The TV owns and unlocks the shared audio context.
export class PresenterVoice {
    private request?: AbortController;
    private source?: AudioBufferSourceNode;
    private gain?: GainNode;
    private analyser?: AnalyserNode;
    private frame?: number;
    private volume = 0;
    private trim = 1;
    private timeout?: ReturnType<typeof setTimeout>;
    constructor(
        private context: AudioContext,
        private articulate: (level: number, progress: number) => void,
        private ended: () => void,
    ) {}

    get busy() {
        return !!this.request;
    }
    setVolume(volume: number) {
        this.volume = volume;
        if (!volume) this.stop();
        else if (this.gain) this.gain.gain.value = volume * this.trim;
    }
    stop() {
        if (!this.request) return;
        this.request.abort();
        this.request = undefined;
        clearTimeout(this.timeout);
        if (this.frame !== undefined) cancelAnimationFrame(this.frame);
        if (this.source) {
            this.source.onended = null;
            this.source.stop();
            this.source.disconnect();
            this.source = undefined;
        }
        this.gain?.disconnect();
        this.analyser?.disconnect();
        this.gain = undefined;
        this.analyser = undefined;
        this.frame = undefined;
        this.articulate(0, 0);
        this.ended();
    }

    async play(id: string, windowMs: number) {
        if (!this.volume || this.busy || this.context.state !== 'running')
            return false;
        const request = (this.request = new AbortController());
        const start = performance.now();
        this.timeout = setTimeout(() => this.stop(), 1200);
        try {
            const response = await fetch(voiceFolder + '/' + id + '.mp3', {
                signal: request.signal,
            });
            if (!response.ok) throw Error('Missing audio');
            const buffer = await this.context.decodeAudioData(
                await response.arrayBuffer(),
            );
            if (request.signal.aborted) return false;
            if (
                this.context.state !== 'running' ||
                !fits(
                    buffer.duration * 1000,
                    windowMs,
                    performance.now() - start,
                )
            ) {
                this.stop();
                return false;
            }
            clearTimeout(this.timeout);
            const source = this.context.createBufferSource();
            const gain = (this.gain = this.context.createGain());
            const analyser = (this.analyser = this.context.createAnalyser());
            this.trim = isReaction(id) ? 0.75 : 1;
            gain.gain.value = this.volume * this.trim;
            analyser.fftSize = 2048;
            const samples = new Uint8Array(analyser.fftSize);
            const progress = speechClock(
                buffer.getChannelData(0),
                buffer.sampleRate,
            );
            const sample = () => {
                analyser.getByteTimeDomainData(samples);
                this.articulate(
                    jawOpening(samples),
                    progress(this.context.currentTime - startedAt),
                );
                this.frame = requestAnimationFrame(sample);
            };
            source.buffer = buffer;
            source.connect(analyser);
            analyser.connect(gain);
            gain.connect(this.context.destination);
            source.onended = () => this.stop();
            const startedAt = this.context.currentTime;
            source.start();
            this.source = source;
            sample();
            return true;
        } catch {
            if (!request.signal.aborted) this.stop();
            return false;
        }
    }
}
