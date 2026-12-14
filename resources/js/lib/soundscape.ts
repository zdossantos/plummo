import { bonusScenes } from './bonus-scenes';
import samples from './studio-samples.json';
import type { StudioEvent } from './studio-events';
import { studioSound } from './studio-audio';
import type { StudioCue } from './studio';
import type { InjectionKey, Ref } from 'vue';
import type { BonusKind } from '@/types/rooms';

const stageFile = '/audio/sfx/studio.mp3';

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

const playlist = [
    '/audio/plummo-ambiance.mp3',
    '/audio/velours.mp3',
    '/audio/confettis.mp3',
];
export class Soundscape {
    private context: AudioContext;
    private ambiance: GainNode;
    private voices: GainNode;
    private stage: GainNode;
    private active = new Set<AudioBufferSourceNode>();
    private quiet = false;
    private lastEffect = new Map<StudioEvent, number>();
    private themeMix: GainNode;
    private motif?: GainNode;
    private counting = false;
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
        this.stage = this.context.createGain();
        this.stage.gain.value = 0;
        this.stage.connect(this.context.destination);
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
        const music = this.loadSample(playlist[0]);
        for (const file of [
            stageFile,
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
        this.playTrack(0, buffer);
    }
    private playTrack(index: number, buffer: AudioBuffer) {
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.onended = async () => {
            if (this.lifetime.signal.aborted) return;
            source.disconnect();
            // Keep only the current long track decoded. Skip an unavailable track.
            this.samples.delete(playlist[index]);
            const next = (index + 1) % playlist.length;
            const track = await this.loadSample(playlist[next]).catch(
                () => null,
            );
            if (!this.lifetime.signal.aborted)
                this.playTrack(next, track ?? buffer);
        };
        source.connect(this.ambiance);
        source.start();
        this.music = source;
    }
    private lastPop = -Infinity;
    pop(
        pan: number,
        trait?: import('@/types/memories').Personality,
        preview = false,
    ) {
        const ctx = this.context,
            at = ctx.currentTime;
        if (
            ctx.state !== 'running' ||
            this.ducked ||
            this.quiet ||
            !this.volume ||
            (!preview && at - this.lastPop < 0.9)
        )
            return;
        // A user-triggered preview should be audible even on the first frame
        // of the normal 80 ms fade-in. Keep the same volume and mute controls.
        if (preview)
            this.stage.gain.setTargetAtTime(this.volume * 0.52, at, 0.003);
        this.lastPop = at;
        const note = ctx.createOscillator(),
            gain = ctx.createGain(),
            stereo = ctx.createStereoPanner();
        const pitch =
            { classic: 510, shy: 640, joker: 390, star: 760 }[
                trait ?? 'classic'
            ] *
            (1 + pan * 0.08);
        note.frequency.setValueAtTime(pitch, at);
        note.frequency.exponentialRampToValueAtTime(pitch * 1.52, at + 0.026);
        note.frequency.exponentialRampToValueAtTime(pitch * 0.64, at + 0.116);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.42, at + 0.012);
        gain.gain.linearRampToValueAtTime(0.28, at + 0.064);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.135);
        stereo.pan.value = pan;
        note.connect(gain).connect(stereo).connect(this.stage);
        note.start(at);
        note.stop(at + 0.14);
    }
    setVolume(volume: number, ducked: boolean, quiet = false) {
        if ((volume <= 0 && this.volume > 0) || (quiet && !this.quiet))
            this.stopCues();
        this.quiet = quiet;
        ducked ||= quiet;
        this.volume = volume;
        this.ducked = ducked;
        if (ducked || volume <= 0) this.fadeMotif();
        const attack = volume <= 0 ? 0.008 : ducked ? 0.04 : undefined;
        this.ambiance.gain.setTargetAtTime(
            quiet ? 0 : ambianceVolume(volume, ducked),
            this.context.currentTime,
            quiet ? 0.008 : (attack ?? 0.4),
        );
        this.stage.gain.setTargetAtTime(
            quiet ? 0 : volume * (ducked ? 0.105 : 0.52),
            this.context.currentTime,
            quiet ? 0.008 : (attack ?? 0.08),
        );
        this.voices.gain.setTargetAtTime(
            quiet ? 0 : volume * (ducked ? 0.01 : 0.09),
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
    stopCues() {
        this.playbackGeneration++;
        this.fadeMotif();
        for (const source of this.active) source.stop();
        this.active.clear();
        this.lastEffect.clear();
    }
    private async sample(file: string, clip?: keyof typeof samples, delay = 0) {
        if (
            this.lifetime.signal.aborted ||
            this.quiet ||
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
                this.context.currentTime - at > (clip ? 0.15 : 0.75)
            )
                return;
            const source = this.context.createBufferSource();
            source.buffer = buffer;
            source.connect(clip ? this.stage : this.voices);
            source.onended = () => {
                this.active.delete(source);
                source.disconnect();
            };
            if (clip) {
                const [offset, length] = samples[clip];
                source.start(at + delay, offset, length);
            } else source.start();
            this.active.add(source);
        } catch {
            // Missing audio remains silent; the next event can retry the request.
        }
    }
    stopCountdown() {
        if (this.counting) this.fadeMotif();
    }
    private fadeMotif() {
        // Fade even scheduled notes permanently so an unmute can't revive an old cue.
        this.motif?.gain.setTargetAtTime(0, this.context.currentTime, 0.008);
        this.motif = undefined;
        this.counting = false;
    }
    event(cue: StudioEvent) {
        if (
            cue === 'opening' ||
            cue === 'game' ||
            cue === 'podium' ||
            cue === 'reveal'
        ) {
            this.studio(cue);
            if (cue === 'podium') void this.sample(stageFile, 'crowd', 0.64);
            return;
        }
        const now = this.context.currentTime;
        const drawing = cue === 'pencil' || cue === 'erase';
        const key = drawing ? 'pencil' : cue;
        if (
            now - (this.lastEffect.get(key) ?? -Infinity) <
            (drawing ? 0.72 : 0.22)
        )
            return;
        this.lastEffect.set(key, now);
        if (cue === 'chat') return this.chirp();
        if (
            ['gavel', 'correct', 'miss', 'round', 'panels', 'page'].includes(
                cue,
            )
        )
            this.fadeMotif();
        return this.sample(stageFile, cue);
    }
    studio(cue: StudioCue | number) {
        if (
            this.lifetime.signal.aborted ||
            this.ducked ||
            this.volume <= 0 ||
            this.context.state !== 'running'
        )
            return;
        this.fadeMotif();
        // The loop keeps its place. Each beat postpones the release, independently
        // of master volume, so it cannot turn sound back on after a mute.
        const now = this.context.currentTime;
        const mix = this.themeMix.gain;
        mix.cancelScheduledValues(now);
        mix.setTargetAtTime(typeof cue === 'number' ? 0.25 : 0.4, now, 0.09);
        mix.setTargetAtTime(1, now + (cue === 'podium' ? 1.8 : 1.1), 0.3);
        this.counting = typeof cue === 'number';
        this.motif = this.context.createGain();
        this.motif.connect(this.stage);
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
        this.stopCues();
        this.samples.clear();
        if (this.music) this.music.onended = null;
        this.music?.stop();
        this.music?.disconnect();
        void this.context.close();
    }
}
