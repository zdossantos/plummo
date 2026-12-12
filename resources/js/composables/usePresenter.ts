import { isReaction } from '@/lib/presenterReactions';
import { usePage } from '@inertiajs/vue3';
import { onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { SharedProps } from '@/types';
import type { GameState, RoomState, Snapshot } from '@/types/rooms';
import { closedMouth, frenchMouth } from '@/lib/presenterMouth';
import { PresenterMemory } from '@/lib/presenterMemory';
import { presenterAllowed, presenterEvents } from '@/lib/presenterEvents';
import {
    parseManifest,
    PresenterHistory,
    PresenterVoice,
    readPreferences,
    voiceFolder,
} from '@/lib/presenterPlayback';

type ScreenProps = {
    room: RoomState | null;
    game: GameState | null;
    enabled: boolean;
    closed: boolean;
    connected: boolean;
    volume: number;
    serverNow: number;
};
const key = 'plummo.presenter';
function read(room?: string) {
    try {
        return room
            ? sessionStorage.getItem(key + '.' + room)
            : localStorage.getItem(key);
    } catch {
        return null;
    }
}
function persist(value: unknown, room?: string) {
    try {
        if (room)
            sessionStorage.setItem(
                key + '.' + room,
                typeof value === 'string' ? value : JSON.stringify(value),
            );
        else localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Private mode may block Web Storage. In-memory controls still work.
    }
}

function sameScene(a: Snapshot, b: Snapshot) {
    return (
        a.room.code === b.room.code &&
        a.room.party?.id === b.room.party?.id &&
        a.room.party?.phase === b.room.party?.phase &&
        a.room.party?.step === b.room.party?.step &&
        a.game?.id === b.game?.id &&
        a.game?.round.number === b.game?.round.number &&
        a.game?.phase === b.game?.phase
    );
}

export function usePresenter(props: ScreenProps) {
    const page = usePage<SharedProps>();
    const preferences = readPreferences(read());
    const level = ref(preferences.level);
    const volume = ref(preferences.volume);
    const line = ref<string | null>(null);
    const lineId = ref<string | null>(null);
    const mouth = shallowRef(closedMouth);
    let articulate = frenchMouth('');
    const available = ref(false);
    const hidden = ref(false);
    const controller = new AbortController();
    let manifest: ReturnType<typeof parseManifest> = {};
    let voice: PresenterVoice | undefined;
    let previous: Snapshot | null = null;
    let history = new PresenterHistory();
    let memory = new PresenterMemory();
    let savedMemory: string | null = null;
    let roomCode: string | undefined;
    let stale: RoomState | null | undefined;
    let initialized = false;

    function unlock(context: AudioContext) {
        if (page.props.locale !== 'fr') return;
        voice ??= new PresenterVoice(
            context,
            (amplitude, progress) =>
                (mouth.value = articulate(progress, amplitude)),
            () => {
                line.value = null;
                lineId.value = null;
            },
        );
    }
    function visibility() {
        hidden.value = document.hidden;
    }
    onMounted(async () => {
        if (page.props.locale !== 'fr') return;
        visibility();
        document.addEventListener('visibilitychange', visibility);
        try {
            const response = await fetch(voiceFolder + '/manifest.json', {
                signal: controller.signal,
            });
            if (!response.ok) return;
            manifest = parseManifest(await response.json());
            available.value = Object.keys(manifest).length > 0;
        } catch {
            // The voice pack is optional. Its absence must not disable game audio.
        }
    });
    onBeforeUnmount(() => {
        controller.abort();
        document.removeEventListener('visibilitychange', visibility);
        voice?.stop();
    });
    watch([level, volume], () =>
        persist({ level: level.value, volume: volume.value }),
    );
    watch(
        () => [
            props.room,
            props.game,
            props.enabled,
            props.closed,
            props.connected,
            props.serverNow,
            props.volume,
            volume.value,
            level.value,
            available.value,
            hidden.value,
            page.props.locale,
        ],
        () => {
            const { room, game, serverNow } = props;
            if (!props.connected || hidden.value || props.closed || !room) {
                stale = room;
                previous = null;
                initialized = true;
                voice?.stop();
                return;
            }
            // On reconnect wait for new server data, then take a silent baseline.
            if (stale === room) return;
            const changedRoom =
                roomCode !== undefined && roomCode !== room.code;
            if (roomCode !== room.code) {
                if (changedRoom) {
                    voice?.stop();
                    previous = null;
                }
                savedMemory = read('memory.' + room.code);
                memory = new PresenterMemory(savedMemory);
                roomCode = room.code;
                history = new PresenterHistory(read(roomCode));
            }
            const current: Snapshot = {
                room,
                game,
                serverTime: serverNow,
                me: null,
            };
            const before = previous;
            previous = current;
            const observation = memory.observe(before, current);
            const serialized = JSON.stringify(memory);
            if (serialized !== savedMemory) {
                persist(serialized, 'memory.' + room.code);
                savedMemory = serialized;
            }
            if (stale !== undefined || changedRoom) {
                initialized = true;
                stale = undefined;
                return;
            }
            if (
                !voice ||
                !props.enabled ||
                !available.value ||
                page.props.locale !== 'fr' ||
                level.value === 'off' ||
                !props.volume ||
                !volume.value
            ) {
                voice?.stop();
                return;
            }
            if (before && !sameScene(before, current)) voice.stop();
            voice.setVolume(props.volume * volume.value);
            if (!presenterAllowed(current)) {
                voice.stop();
                initialized = true;
                return;
            }
            const events = [
                ...observation.events,
                ...presenterEvents(initialized ? before : null, current),
            ];
            initialized = true;
            if (!events.length || voice.busy) return;
            const cue = history.select(
                events,
                manifest,
                level.value,
                Date.now(),
                observation.stage,
            );
            if (!cue) return;
            articulate = frenchMouth(isReaction(cue.id) ? '' : cue.text);
            void voice.play(cue.id, cue.windowMs).then((started) => {
                if (!started || !voice?.busy) return;
                history.played(cue.id, Date.now(), manifest[cue.id].durationMs);
                persist(history, room.code);
                line.value = cue.text;
                lineId.value = cue.id;
            });
        },
    );
    return { line, lineId, mouth, level, volume, available, unlock };
}
