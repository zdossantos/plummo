import { computed, ref, watch, type Ref } from 'vue';
import type { GameType } from '@/types/rooms';

export type GameOptions = {
    packs: { id: number; name: string }[];
    connectedPlayers: number;
    availability: { total: number; unseen: number } | null;
    distinctSongs: number | null;
};

async function fetchOptions(
    code: string,
    type: GameType,
    packs: number[],
    signal: AbortSignal,
): Promise<GameOptions> {
    const response = await fetch(`/rooms/${code}/game-options`, {
        method: 'POST',
        signal,
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-TOKEN':
                document.querySelector<HTMLMetaElement>(
                    'meta[name="csrf-token"]',
                )?.content ?? '',
        },
        body: JSON.stringify({
            type,
            ...(packs.length && type !== 'mini_games' ? { packs } : {}),
        }),
    });
    if (!response.ok) throw new Error();
    return response.json();
}

export function useGameOptions(
    props: { code: string; playerCount?: number },
    gameType: Ref<GameType>,
    selected: Ref<number[]>,
    request = fetchOptions,
) {
    const packs = ref<GameOptions['packs']>([]);
    const availability = ref<GameOptions['availability']>(null);
    const distinctSongs = ref<number | null>(null);
    const fetchedPlayers = ref(0);
    const connectedPlayers = computed(
        () => props.playerCount ?? fetchedPlayers.value,
    );
    const loading = ref(true);
    const failed = ref(false);
    const refresh = ref(0);

    // Reset before the batched request watcher so a switch sends only the new selection.
    watch(
        gameType,
        () => {
            selected.value = [];
            packs.value = [];
        },
        { flush: 'sync' },
    );
    watch(
        [() => props.code, gameType, selected, refresh],
        async ([code, type, ids], _, onCleanup) => {
            const controller = new AbortController();
            onCleanup(() => controller.abort());
            loading.value = true;
            availability.value = null;
            distinctSongs.value = null;
            failed.value = false;
            try {
                const data = await request(code, type, ids, controller.signal);
                if (controller.signal.aborted) return;
                packs.value = data.packs;
                fetchedPlayers.value = data.connectedPlayers;
                const retained = ids.filter((id) =>
                    data.packs.some((pack) => pack.id === id),
                );
                if (retained.length !== ids.length) {
                    selected.value = retained;
                    return;
                }
                availability.value = data.availability;
                distinctSongs.value = data.distinctSongs;
            } catch {
                if (!controller.signal.aborted) failed.value = true;
            } finally {
                if (!controller.signal.aborted) loading.value = false;
            }
        },
        { immediate: true },
    );
    return {
        packs,
        availability,
        distinctSongs,
        connectedPlayers,
        loading,
        failed,
        retry: () => refresh.value++,
    };
}
