import { expect, test } from 'bun:test';
import {
    parseManifest,
    PresenterHistory,
    fits,
    readPreferences,
} from '../../resources/js/lib/presenterPlayback';

const catalog = parseManifest({
    FR001: { text: 'Bienvenue', durationMs: 1500 },
    FR002: { text: 'La roue', durationMs: 3200 },
    FR003: { text: 'Prêts ?', durationMs: 1200 },
});
const cue = (key: string, ids = ['FR001'], windowMs = 6000) => ({
    key,
    ids,
    windowMs,
});

test('accepts only local French IDs, subtitles and finite positive durations', () => {
    expect(parseManifest(null)).toEqual({});
    expect(
        parseManifest({
            '../evil': catalog.FR001,
            FR004: { text: '', durationMs: 1000 },
            FR005: { text: 'test', durationMs: Infinity },
            FR006: { text: 'a', durationMs: 0 },
            FR007: null,
            FR008: catalog.FR001,
        }),
    ).toEqual({ FR008: catalog.FR001 });
});

test('skips missing or overlong takes, respects event priority and consumes the batch once', () => {
    const history = new PresenterHistory();
    const events = [
        cue('a', ['FR004', 'FR002'], 2000),
        cue('b', ['FR001']),
        cue('c', ['FR003']),
    ];
    expect(history.select(events, catalog, 'normal', 0)?.id).toBe('FR001');
    expect(history.select(events, catalog, 'normal', 90000)).toBeNull();
    expect(
        history.select([cue('d', ['FR004'])], catalog, 'wild', 96000),
    ).toBeNull();
});

test('remembers a played take across reload and never repeats immediately, even with one candidate', () => {
    const history = new PresenterHistory();
    history.played('FR001', 1000);
    const restored = new PresenterHistory(JSON.stringify(history));
    expect(restored.select([cue('a')], catalog, 'wild', 99000)).toBeNull();
    expect(
        restored.select(
            [cue('b', ['FR001', 'FR002'])],
            catalog,
            'normal',
            99000,
        )?.id,
    ).toBe('FR002');
});

test('cooldowns consume the event, never defer it until the next snapshot', () => {
    for (const [mode, delay] of [
        ['wild', 7500],
        ['normal', 18000],
        ['quiet', 45000],
    ] as const) {
        const history = new PresenterHistory();
        history.played('FR003', 1000);
        expect(history.select([cue('a')], catalog, mode, delay)).toBeNull();
        expect(
            history.select([cue('a')], catalog, mode, delay + 1000),
        ).toBeNull();
        expect(
            history.select([cue('b')], catalog, mode, delay + 1000)?.id,
        ).toBe('FR001');
    }
});

test('off never speaks, invalid settings use defaults, persisted preferences survive', () => {
    expect(
        new PresenterHistory('{').select([cue('a')], catalog, 'off', 0),
    ).toBeNull();
    expect(readPreferences('{')).toEqual({ level: 'normal', volume: 1 });
    expect(readPreferences('{"level":"foo","volume":-1}')).toEqual({
        level: 'normal',
        volume: 1,
    });
    expect(readPreferences('{"level":"quiet","volume":0.45}')).toEqual({
        level: 'quiet',
        volume: 0.45,
    });
});

test('late downloads and takes exceeding the remaining window are discarded', () => {
    expect(fits(2000, 3100, 300)).toBeTrue();
    expect(fits(2000, 2100, 300)).toBeFalse();
    expect(fits(2000, 9000, 2000)).toBeFalse();
});

import {
    PresenterVoice,
    jawOpening,
} from '../../resources/js/lib/presenterPlayback';

test('a late decode after mute cannot start speech, even if the device has unmuted again', async () => {
    let decoded!: (value: AudioBuffer) => void;
    let started = false;
    const context = {
        state: 'running',
        decodeAudioData: () =>
            new Promise<AudioBuffer>((resolve) => {
                decoded = resolve;
            }),
        createBufferSource: () => {
            started = true;
            throw Error('played after mute');
        },
    } as unknown as AudioContext;
    const original = globalThis.fetch;
    try {
        globalThis.fetch = (async () => new Response('audio')) as typeof fetch;
        const voice = new PresenterVoice(
            context,
            () => {},
            () => {},
        );
        voice.setVolume(0.7);
        const load = voice.play('FR002', 5500);
        await Bun.sleep(0);
        expect(voice.busy).toBeTrue();
        voice.setVolume(0);
        voice.setVolume(0.7);
        decoded({ duration: 3 } as AudioBuffer);
        expect(await load).toBeFalse();
        expect(started).toBeFalse();
        expect(voice.busy).toBeFalse();
    } finally {
        globalThis.fetch = original;
    }
});

test('missing files and failed decodes clear the slot without crashing the game', async () => {
    const original = globalThis.fetch;
    try {
        const voice = new PresenterVoice(
            {
                state: 'running',
                decodeAudioData: async () => {
                    throw Error('decode');
                },
            } as unknown as AudioContext,
            () => {},
            () => {},
        );
        voice.setVolume(1);
        for (const status of [404, 200]) {
            globalThis.fetch = (async () =>
                new Response('audio', { status })) as typeof fetch;
            expect(await voice.play('FR001', 6000)).toBeFalse();
            expect(voice.busy).toBeFalse();
        }
    } finally {
        globalThis.fetch = original;
    }
});

test('one track at a time follows volume, amplitude and natural completion, even after a failed start', async () => {
    const original = globalThis.fetch;
    const frame = globalThis.requestAnimationFrame;
    const cancel = globalThis.cancelAnimationFrame;
    let amplitude = 0;
    let progress = 0;
    let sample: FrameRequestCallback = () => {};
    let ended = 0;
    let started = false;
    let canStart = false;
    const gain = { gain: { value: 0 }, connect() {}, disconnect() {} };
    const source = {
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start() {
            if (!canStart) throw Error('cannot play');
            started = true;
        },
        stop() {
            if (!started) throw Error('cannot stop before start');
            started = false;
        },
    };
    const context = {
        state: 'running',
        currentTime: 10,
        decodeAudioData: async () => ({
            duration: 1,
            sampleRate: 1000,
            getChannelData: () => new Float32Array(1000).fill(0.2),
        }),
        createBufferSource: () => source,
        createGain: () => gain,
        createAnalyser: () => ({
            connect() {},
            disconnect() {},
            getByteTimeDomainData(samples: Uint8Array) {
                samples.fill(141);
            },
        }),
    } as unknown as AudioContext;
    try {
        globalThis.fetch = (async () => new Response('audio')) as typeof fetch;
        globalThis.requestAnimationFrame = (callback) => {
            sample = callback;
            return 1;
        };
        globalThis.cancelAnimationFrame = () => {};
        const voice = new PresenterVoice(
            context,
            (value, position) => {
                amplitude = value;
                progress = position;
            },
            () => ended++,
        );
        voice.setVolume(0.7);
        expect(await voice.play('FR002', 5500)).toBeFalse();
        expect(voice.busy).toBeFalse();
        canStart = true;
        expect(await voice.play('FR002', 5500)).toBeTrue();
        expect(await voice.play('FR003', 5500)).toBeFalse();
        expect(gain.gain.value).toBe(0.7);
        expect(amplitude).toBe(0.5);
        expect(progress).toBe(0);
        Object.assign(context, { currentTime: 10.6 });
        sample(0);
        expect(progress).toBeCloseTo(0.6);
        voice.setVolume(0.2);
        expect(gain.gain.value).toBe(0.2);
        source.onended?.();
        expect(voice.busy).toBeFalse();
        expect(amplitude).toBe(0);
        expect(progress).toBe(0);
        expect(ended).toBe(2);
    } finally {
        globalThis.fetch = original;
        globalThis.requestAnimationFrame = frame;
        globalThis.cancelAnimationFrame = cancel;
    }
});

test('jaw ignores an isolated click and follows sustained speech through a pause', () => {
    const samples = new Uint8Array(2048).fill(128);
    samples[1] = 255;
    expect(jawOpening(samples)).toBe(0);
    expect(jawOpening(samples.fill(136))).toBeGreaterThan(0);
    expect(jawOpening(samples.fill(160))).toBeGreaterThan(
        jawOpening(samples.fill(136)),
    );
    expect(jawOpening(samples.fill(255))).toBe(1);
    expect(jawOpening(samples.fill(128))).toBe(0);
});

test('the silence after a line starts at its end, including after reload', () => {
    const h = new PresenterHistory();
    h.played('FR003', 1000, 3000);
    const restored = new PresenterHistory(JSON.stringify(h));
    expect(restored.select([cue('early')], catalog, 'wild', 9500)).toBeNull();
    expect(restored.select([cue('ok')], catalog, 'wild', 11500)?.id).toBe(
        'FR001',
    );
});
