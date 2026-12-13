import { bonusScenes } from './bonus-scenes';
import { studioSound } from './studio-audio';
import type { StudioCue } from './studio';
import type { InjectionKey, Ref } from 'vue';
import type { BonusKind } from '@/types/rooms';

export function bonusSoundFile(kind: BonusKind): string {
    return `/audio/sfx/scenes/${kind}.mp3`;
}

export const soundSettings: InjectionKey<{
    enabled: Ref<boolean>;
    volume: Ref<number>;
    media: Ref<HTMLAudioElement | undefined>;
    blocked: Ref<boolean>;
}> = Symbol('plummo-sound');
export function ambianceVolume(volume: number, blind: boolean): number {
    return volume * (blind ? 0.06 : 0.3);
}

/** Decoded original theme loops continuously without a media seek at the junction. */
export class Soundscape {
    private context: AudioContext;
    private ambiance: GainNode;
    private voices: GainNode;
    private themeMix: GainNode;
    private motif?: GainNode;
    private ducked = false;
    private music?: AudioBufferSourceNode;
    private readonly lifetime = new AbortController();
    private volume = 0;
    private playbackGeneration = 0;
    private samples = new Map<string, Promise<AudioBuffer>>();
    constructor() {
        this.context = new AudioContext();
        this.ambiance = this.context.createGain();
        this.voices = this.context.createGain();
        this.ambiance.gain.value = 0;
        this.voices.gain.value = 0;
        this.themeMix = this.context.createGain();
        this.ambiance.connect(this.themeMix);
        this.themeMix.connect(this.context.destination);
        this.voices.connect(this.context.destination);
    }
    get audioContext() {
        return this.context;
    }
    async start() {
        if (this.lifetime.signal.aborted) return;
        await this.context.resume();
        if (this.lifetime.signal.aborted || this.music) return;
        const music = this.loadSample('/audio/plummo-ambiance.mp3');
        for (const file of [
            ...Object.keys(bonusScenes).map((kind) =>
                bonusSoundFile(kind as BonusKind),
            ),
            '/audio/sfx/select_001.mp3',
            '/audio/sfx/select_002.mp3',
        ]) {
            void this.loadSample(file).catch(() => {});
        }
        const buffer = await music;
        if (this.lifetime.signal.aborted || this.music) return;
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(this.ambiance);
        source.start();
        this.music = source;
    }
    setVolume(volume: number, ducked: boolean) {
        if (volume <= 0 && this.volume > 0) this.playbackGeneration++;
        this.volume = volume;
        this.ducked = ducked;
        if (ducked || volume <= 0) this.fadeMotif();
        const attack = volume <= 0 ? 0.008 : ducked ? 0.04 : undefined;
        this.ambiance.gain.setTargetAtTime(
            ambianceVolume(volume, ducked),
            this.context.currentTime,
            attack ?? 0.4,
        );
        this.voices.gain.setTargetAtTime(
            volume * (ducked ? 0.01 : 0.09),
            this.context.currentTime,
            attack ?? 0.1,
        );
    }
    private loadSample(file: string): Promise<AudioBuffer> {
        let loading = this.samples.get(file);
        if (!loading) {
            loading = (async () => {
                const response = await fetch(file, {
                    signal: this.lifetime.signal,
                });
                if (!response.ok) throw new Error('Could not load audio');
                return this.context.decodeAudioData(
                    await response.arrayBuffer(),
                );
            })().catch((error: unknown) => {
                this.samples.delete(file);
                throw error;
            });
            this.samples.set(file, loading);
        }
        return loading;
    }
    private async sample(file: string) {
        if (
            this.lifetime.signal.aborted ||
            this.volume <= 0 ||
            this.context.state !== 'running'
        )
            return;
        const at = this.context.currentTime;
        const generation = this.playbackGeneration;
        try {
            const buffer = await this.loadSample(file);
            // A slow download must not announce an old action or undo a mute.
            if (
                this.lifetime.signal.aborted ||
                generation !== this.playbackGeneration ||
                this.volume <= 0 ||
                this.context.state !== 'running' ||
                this.context.currentTime - at > 0.75
            )
                return;
            const source = this.context.createBufferSource();
            source.buffer = buffer;
            source.connect(this.voices);
            source.onended = () => source.disconnect();
            source.start();
        } catch {
            // Missing audio remains silent; the next event can retry the request.
        }
    }
    private fadeMotif() {
        // Fade even scheduled notes permanently so an unmute can't revive an old cue.
        this.motif?.gain.setTargetAtTime(0, this.context.currentTime, 0.008);
        this.motif = undefined;
    }
    studio(cue: StudioCue | number | 'curtain') {
        if (
            this.lifetime.signal.aborted ||
            this.ducked ||
            this.volume <= 0 ||
            this.context.state !== 'running'
        )
            return;
        this.fadeMotif();
        if (cue === 'curtain')
            return this.sample('/audio/sfx/scenes/curtain.mp3');
        // The loop keeps its place. Each beat postpones the release, independently
        // of master volume, so it cannot turn sound back on after a mute.
        const now = this.context.currentTime;
        const mix = this.themeMix.gain;
        mix.cancelScheduledValues(now);
        mix.setTargetAtTime(typeof cue === 'number' ? 0.25 : 0.4, now, 0.09);
        mix.setTargetAtTime(1, now + (cue === 'podium' ? 1.8 : 1.1), 0.3);
        this.motif = this.context.createGain();
        this.motif.connect(this.voices);
        studioSound(this.context, this.motif, cue);
    }
    chirp(seed = 0) {
        return this.sample(`/audio/sfx/select_00${(seed % 2) + 1}.mp3`);
    }
    prank(kind: BonusKind) {
        return this.sample(bonusSoundFile(kind));
    }
    close() {
        this.lifetime.abort();
        this.samples.clear();
        this.music?.stop();
        this.music?.disconnect();
        void this.context.close();
    }
}
