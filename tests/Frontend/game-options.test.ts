import { expect, test } from 'bun:test';
import { effectScope, nextTick, ref, reactive } from 'vue';
import {
    useGameOptions,
    type GameOptions,
} from '../../resources/js/composables/useGameOptions';
import type { GameType } from '../../resources/js/types/rooms';

function fixture() {
    const scope = effectScope();
    const props = reactive({ code: 'ABCDEF', playerCount: 4 });
    const type = ref<GameType>('quiz');
    const selected = ref([9]);
    const requests: {
        signal: AbortSignal;
        resolve: (data: GameOptions) => void;
        reject: () => void;
        packs: number[];
    }[] = [];
    const options = scope.run(() =>
        useGameOptions(
            props,
            type,
            selected,
            (_code, _type, packs, signal) =>
                new Promise<GameOptions>((resolve, reject) =>
                    requests.push({ signal, resolve, reject, packs }),
                ),
        ),
    )!;
    return { type, selected, scope, requests, options, props };
}
const available: GameOptions = {
    packs: [{ id: 2, name: 'Nature' }],
    connectedPlayers: 4,
    distinctSongs: null,
    availability: { unseen: 8, total: 9 },
};
test('changing game clears the old pack in one request and ignores late replies', async () => {
    const { scope, type, selected, requests, options } = fixture();
    try {
        expect(requests[0].packs).toEqual([9]);
        type.value = 'drawing';
        await nextTick();
        expect(selected.value).toEqual([]);
        expect(requests).toHaveLength(2);
        expect(requests[1].packs).toEqual([]);
        expect(requests[0].signal.aborted).toBe(true);
        requests[1].resolve(available);
        await nextTick();
        requests[0].resolve({ ...available, availability: null });
        await nextTick();
        expect(options.availability.value).toEqual(available.availability);
    } finally {
        scope.stop();
    }
});
test('missing packs trigger one refreshed count and disposal aborts pending requests', async () => {
    const { scope, selected, requests, options } = fixture();
    requests[0].resolve(available);
    await nextTick();
    await nextTick();
    expect(selected.value).toEqual([]);
    expect(requests).toHaveLength(2);
    expect(options.availability.value).toBeNull();
    scope.stop();
    expect(requests[1].signal.aborted).toBe(true);
});
test('failed loading can retry without stale stock or a leftover error', async () => {
    const { scope, requests, options } = fixture();
    try {
        requests[0].reject();
        await nextTick();
        expect(options.failed.value).toBe(true);
        options.retry();
        await nextTick();
        expect(options.failed.value).toBe(false);
        requests[1].resolve({
            ...available,
            packs: [{ id: 9, name: 'Sports' }],
        });
        await nextTick();
        expect(options.availability.value).toEqual(available.availability);
    } finally {
        scope.stop();
    }
});

test('joining players update the live count without invalidating the same catalogue', async () => {
    const { scope, requests, options, props } = fixture();
    try {
        requests[0].resolve({
            ...available,
            packs: [{ id: 9, name: 'Sports' }],
        });
        await nextTick();
        props.playerCount = 5;
        await nextTick();
        expect(options.connectedPlayers.value).toBe(5);
        expect(requests).toHaveLength(1);
        expect(options.availability.value).toEqual(available.availability);
    } finally {
        scope.stop();
    }
});
