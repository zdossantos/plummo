import { expect, test } from 'bun:test';
import { playAudio } from '../../resources/js/lib/audio';
import { bonusScenes } from '../../resources/js/lib/bonus-scenes';

test('reloads a failed media request before retry and restores its position after metadata', async () => {
    let loaded = false;
    let metadata: (() => void) | undefined;
    const element = {
        error: { code: 4 },
        currentTime: 12,
        load() {
            loaded = true;
            this.currentTime = 0;
        },
        addEventListener(event: string, callback: () => void) {
            if (event === 'loadedmetadata') metadata = callback;
        },
        async play() {
            if (!loaded) throw new Error('Failed media remains unusable');
        },
    };
    await playAudio(element as unknown as HTMLAudioElement);
    expect(loaded).toBe(true);
    metadata?.();
    expect(element.currentTime).toBe(12);
});

test('keeps buffered audio and its position for normal resume or autoplay refusal', async () => {
    let loads = 0;
    const element = {
        error: null,
        currentTime: 5,
        load() {
            loads++;
        },
        async play() {},
    };
    await playAudio(element as unknown as HTMLAudioElement);
    expect(loads).toBe(0);
    expect(element.currentTime).toBe(5);
});

test('keeps ambiance audible during blind excerpts and restores it afterwards', async () => {
    const { ambianceVolume } =
        await import('../../resources/js/lib/soundscape');
    expect(ambianceVolume(0.6, true)).toBeCloseTo(0.036);
    expect(ambianceVolume(0.6, false)).toBeCloseTo(0.18);
    expect(ambianceVolume(0, true)).toBe(0);
});

test('fades smoothly and cancels an obsolete transition before it can overwrite the volume', async () => {
    const { fadeAudio } = await import('../../resources/js/lib/audio');
    const oldRequest = globalThis.requestAnimationFrame;
    const oldCancel = globalThis.cancelAnimationFrame;
    let callback: FrameRequestCallback | undefined;
    let finished = false;
    globalThis.requestAnimationFrame = (fn) => {
        callback = fn;
        return 1;
    };
    globalThis.cancelAnimationFrame = () => {
        callback = undefined;
    };
    try {
        const element = { volume: 0 };
        const start = performance.now();
        const cancel = fadeAudio(element, 0.6, 1000, () => {
            finished = true;
        });
        callback?.(start + 500);
        expect(element.volume).toBeGreaterThan(0.29);
        expect(element.volume).toBeLessThan(0.31);
        expect(finished).toBe(false);
        cancel();
        expect(callback).toBeUndefined();
        const next = performance.now();
        fadeAudio(element, 0, 200, () => {
            finished = true;
        });
        callback?.(next + 201);
        expect(element.volume).toBe(0);
        expect(finished).toBe(true);
    } finally {
        globalThis.requestAnimationFrame = oldRequest;
        globalThis.cancelAnimationFrame = oldCancel;
    }
});

test('keeps audio volume valid when the first animation timestamp precedes the fade start', async () => {
    const { fadeAudio } = await import('../../resources/js/lib/audio');
    const oldRequest = globalThis.requestAnimationFrame;
    const oldCancel = globalThis.cancelAnimationFrame;
    let callback: FrameRequestCallback | undefined;
    globalThis.requestAnimationFrame = (fn) => {
        callback = fn;
        return 1;
    };
    globalThis.cancelAnimationFrame = () => {};
    try {
        let volume = 0;
        const element = {
            get volume() {
                return volume;
            },
            set volume(value: number) {
                if (value < 0 || value > 1)
                    throw new RangeError('Invalid media volume');
                volume = value;
            },
        };
        const before = performance.now() - 16;
        fadeAudio(element, 0.6, 1000);
        callback?.(before);
        expect(volume).toBe(0);
        callback?.(performance.now() + 1001);
        expect(volume).toBe(0.6);
    } finally {
        globalThis.requestAnimationFrame = oldRequest;
        globalThis.cancelAnimationFrame = oldCancel;
    }
});

test('rotates the local score without overlapping tracks or restarting after disposal', async () => {
    const originalContext = globalThis.AudioContext;
    const originalFetch = globalThis.fetch;
    let starts = 0;
    let stops = 0;
    const loads: string[] = [];
    const signals = new Set<AbortSignal | null | undefined>();
    const source = {
        buffer: null,
        loop: false,
        onended: null as null | (() => Promise<void>),
        connect() {},
        start() {
            starts++;
        },
        stop() {
            stops++;
        },
        disconnect() {},
    };
    class FakeContext {
        currentTime = 0;
        state = 'running';
        destination = {};
        createGain() {
            return { gain: { value: 0, setTargetAtTime() {} }, connect() {} };
        }
        createBufferSource() {
            return source;
        }
        async decodeAudioData() {
            return { duration: 147.692 };
        }
        async resume() {}
        async close() {
            this.state = 'closed';
        }
    }
    globalThis.AudioContext = FakeContext as unknown as typeof AudioContext;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
        loads.push(url);
        signals.add(init?.signal);
        return new Response(new ArrayBuffer(8));
    }) as typeof fetch;
    try {
        const { Soundscape } =
            await import('../../resources/js/lib/soundscape');
        const sound = new Soundscape();
        await Promise.all([sound.start(), sound.start()]);
        const preloads = [
            '/audio/plummo-ambiance.mp3',
            '/audio/sfx/studio.mp3',
            '/audio/sfx/select_001.mp3',
            '/audio/sfx/select_002.mp3',
            ...Object.keys(bonusScenes).map(
                (kind) => `/audio/sfx/scenes/${kind}.mp3`,
            ),
        ];
        expect([...loads].sort()).toEqual(preloads.sort());
        expect(starts).toBe(1);
        expect(source.loop).toBe(false);
        sound.setVolume(0, false);
        await sound.start();
        expect(starts).toBe(1);
        await source.onended!();
        await source.onended!();
        expect(starts).toBe(3);
        expect(loads.slice(-2)).toEqual([
            '/audio/velours.mp3',
            '/audio/confettis.mp3',
        ]);
        const ended = source.onended!;
        sound.close();
        await ended();
        expect(starts).toBe(3);
        expect(stops).toBe(1);

        const cancelled = new Soundscape();
        const pending = cancelled.start();
        cancelled.close();
        await pending;
        expect(loads).toHaveLength(preloads.length + 2);
        expect(loads[0]).toBe('/audio/plummo-ambiance.mp3');
        expect([...signals].every((signal) => signal?.aborted)).toBe(true);
    } finally {
        globalThis.AudioContext = originalContext;
        globalThis.fetch = originalFetch;
    }
});

test('audio pranks reuse their loop and restore normal playback on pause, expiry and disposal', async () => {
    const { AudioPranks } = await import('../../resources/js/lib/audio-pranks');
    let repeat: (() => void) | undefined;
    let starts = 0;
    const pranks = new AudioPranks({
        every(fn) {
            repeat = fn;
            starts++;
            return () => {
                repeat = undefined;
            };
        },
    });
    const audio = {
        playbackRate: 1,
        currentTime: 12,
        paused: false,
        duration: 30,
    };
    const effects = [
        {
            id: 'scratch',
            kind: 'scratch' as const,
            actorId: 1,
            startedAt: 0,
            expiresAt: 4,
        },
        {
            id: 'speed',
            kind: 'speed' as const,
            actorId: 1,
            startedAt: 0,
            expiresAt: 8,
        },
    ];
    pranks.update(audio, effects, 1, true);
    pranks.update(audio, effects, 2, true);
    expect(starts).toBe(1);
    expect(audio.playbackRate).toBe(1.5);
    audio.currentTime = 13;
    repeat?.();
    expect(audio.currentTime).toBe(12);
    pranks.update(audio, effects, 4, true);
    expect(repeat).toBeUndefined();
    expect(audio.playbackRate).toBe(1.5);
    pranks.update(audio, effects, 5, false);
    expect(audio.playbackRate).toBe(1);
    pranks.update(audio, effects, 6, true);
    expect(audio.playbackRate).toBe(1.5);
    pranks.dispose();
    expect(audio.playbackRate).toBe(1);
    expect(repeat).toBeUndefined();
});

test('plays decoded local samples once, reuses the cache and respects mute, late loads and disposal', async () => {
    const originalContext = globalThis.AudioContext;
    const originalFetch = globalThis.fetch;
    let starts = 0;
    let loads = 0;
    let resolveLoad: (() => void) | undefined;
    let defer = false;
    const outputs: unknown[] = [];
    const clips: number[][] = [];
    let stops = 0;
    const gains: number[] = [];
    let now = 0;
    class FakeContext {
        get currentTime() {
            return now;
        }
        state = 'running';
        destination = {};
        createGain() {
            const output = {
                gain: {
                    value: 0,
                    setTargetAtTime(value: number) {
                        gains.push(value);
                    },
                },
                connect() {},
            };
            outputs.push(output);
            return output;
        }
        createBufferSource() {
            return {
                buffer: null,
                connect(output: unknown) {
                    expect([outputs[1], outputs[2]]).toContain(output);
                },
                start(...args: number[]) {
                    starts++;
                    if (args.length) clips.push(args);
                },
                disconnect() {},
                stop() {
                    stops++;
                },
                onended: undefined,
            };
        }
        async decodeAudioData() {
            return { duration: 0.3 };
        }
        async close() {
            this.state = 'closed';
        }
    }
    globalThis.AudioContext = FakeContext as unknown as typeof AudioContext;
    globalThis.fetch = (async (url: string) => {
        expect(url.startsWith('/audio/sfx/')).toBe(true);
        loads++;
        if (defer)
            await new Promise<void>((resolve) => {
                resolveLoad = resolve;
            });
        return new Response(new ArrayBuffer(8));
    }) as typeof fetch;
    try {
        const { Soundscape } =
            await import('../../resources/js/lib/soundscape');
        const sound = new Soundscape();
        sound.setVolume(0.6, false);
        await sound.prank('bolt');
        await sound.prank('bolt');
        expect(loads).toBe(1);
        expect(starts).toBe(2);
        sound.setVolume(0, false);
        await sound.prank('paint');
        expect(loads).toBe(1);
        expect(starts).toBe(2);
        sound.setVolume(0.6, true);
        expect(gains.at(-1)).toBeCloseTo(0.006);
        defer = true;
        const mutedDuringLoad = sound.prank('paint');
        sound.setVolume(0, false);
        sound.setVolume(0.6, false);
        resolveLoad?.();
        await mutedDuringLoad;
        expect(starts).toBe(2);
        sound.setVolume(0.6, false);
        const late = sound.prank('dice');
        now = 2;
        resolveLoad?.();
        await late;
        expect(starts).toBe(2);
        const stale = sound.event('round');
        now += 0.2;
        resolveLoad?.();
        await stale;
        expect(clips).toHaveLength(0);
        await sound.event('pencil');
        await sound.event('erase');
        expect(clips).toHaveLength(1);
        expect(clips[0][1]).toBeGreaterThan(0);
        expect(clips[0][2]).toBeLessThan(0.5);
        const beforeQuiet = stops;
        sound.setVolume(0.6, false, true);
        expect(stops).toBeGreaterThan(beforeQuiet);
        expect(gains.slice(-3)).toEqual([0, 0, 0]);
        await sound.event('panels');
        expect(clips).toHaveLength(1);
        sound.setVolume(0.6, true);
        expect(gains.at(-2)).toBeCloseTo(0.6 * 0.105);
        await sound.event('gavel');
        expect(clips).toHaveLength(2);
        const closing = sound.prank('shield');
        sound.close();
        resolveLoad?.();
        await closing;
        expect(starts).toBe(4);
    } finally {
        globalThis.AudioContext = originalContext;
        globalThis.fetch = originalFetch;
    }
});
