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
            /^FR\d{3}$/.test(id) &&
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
    played(id: string, now: number) {
        this.lastMs = now;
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
    ) {
        const fresh = events.filter((event) => !this.seen.includes(event.key));
        this.seen = this.seen
            .concat(fresh.map((event) => event.key))
            .slice(-100);
        if (
            level === 'off' ||
            (this.lastMs !== null && now - this.lastMs < cooldown[level])
        )
            return null;
        for (const { ids, windowMs } of fresh) {
            const valid = ids.filter(
                (id) =>
                    manifest[id] &&
                    id !== this.recent[0] &&
                    fits(manifest[id].durationMs, windowMs, 0),
            );
            if (!valid.length) continue;
            const unused = valid.filter((id) => !this.recent.includes(id));
            const id = unused.length
                ? unused[Math.floor(Math.random() * unused.length)]
                : valid.reduce((a, b) =>
                      this.recent.indexOf(a) > this.recent.indexOf(b) ? a : b,
                  );
            return { id, windowMs, text: manifest[id].text };
        }
        return null;
    }
}

// A single, cancellable track. The TV owns and unlocks the shared audio context.
export class PresenterVoice {
    private request?: AbortController;
    private source?: AudioBufferSourceNode;
    private gain?: GainNode;
    private analyser?: AnalyserNode;
    private frame?: number;
    private volume = 0;
    private timeout?: ReturnType<typeof setTimeout>;
    constructor(
        private context: AudioContext,
        private amplitude: (level: number) => void,
        private ended: () => void,
    ) {}

    get busy() {
        return !!this.request;
    }
    setVolume(volume: number) {
        this.volume = volume;
        if (!volume) this.stop();
        else if (this.gain) this.gain.gain.value = volume;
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
        this.amplitude(0);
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
            gain.gain.value = this.volume;
            analyser.fftSize = 512;
            const samples = new Uint8Array(analyser.fftSize);
            const sample = () => {
                analyser.getByteTimeDomainData(samples);
                let peak = 0;
                for (const n of samples)
                    peak = Math.max(peak, Math.abs(n - 128));
                this.amplitude(Math.min(1, peak / 64));
                this.frame = requestAnimationFrame(sample);
            };
            source.buffer = buffer;
            source.connect(analyser);
            analyser.connect(gain);
            gain.connect(this.context.destination);
            source.onended = () => this.stop();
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
