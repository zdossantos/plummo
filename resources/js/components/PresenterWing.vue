<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import type { GameState, RoomState } from '@/types/rooms';
import { afterImpact, direction, reaction, type Act } from '@/lib/presenterAct';
import { studioCue } from '@/lib/studio';
import PresenterAct from './PresenterAct.vue';

const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    theatre?: boolean;
    quiet: boolean;
    connected: boolean;
}>();
const emit = defineEmits<{ act: [cue: Act] }>();
const wing = ref<HTMLElement>();
const current = ref<Act>();
let take = 0;
const look = ref<ReturnType<typeof direction>>('center');
let curtain: ReturnType<typeof setTimeout>;
let lastImpact = -Infinity;
function clear() {
    clearTimeout(curtain);
    current.value = undefined;
}
function show(cue: Act | null) {
    if (
        !cue ||
        !props.connected ||
        !props.quiet ||
        document.hidden ||
        props.game?.type === 'blind_test' ||
        ['paused', 'resuming'].includes(props.game?.phase ?? '')
    )
        return;
    emit('act', cue);
    clear();
    const player =
        cue.player !== undefined
            ? document.querySelector('[data-dock-player="' + cue.player + '"]')
            : null;
    const center = (el: Element) => {
        const box = el.getBoundingClientRect();
        return box.left + box.width / 2;
    };
    look.value =
        wing.value && player
            ? direction(center(wing.value), center(player))
            : 'center';
    take++;
    current.value = cue;
    curtain = setTimeout(clear, cue.act === 'pull' ? 1350 : 3000);
}
defineExpose({
    impact(events: Parameters<typeof afterImpact>[0]) {
        if (
            !events.length ||
            current.value ||
            performance.now() - lastImpact < 15000
        )
            return;
        const cue = afterImpact(events);
        if (cue) {
            lastImpact = performance.now();
            show(cue);
        }
    },
});
watch(
    () => ({
        room: props.room,
        game: props.game,
        connected: props.connected,
        quiet: props.quiet,
    }),
    (next, old) => {
        if (
            !next.connected ||
            !next.quiet ||
            next.game?.id !== old.game?.id ||
            next.game?.phase !== old.game?.phase ||
            next.game?.round.number !== old.game?.round.number ||
            next.room.party?.phase !== old.room.party?.phase
        )
            clear();
        if (next.connected && old.connected && next.quiet) {
            const signal =
                props.theatre &&
                studioCue(next.room.party, next.game, {
                    party: old.room.party,
                    game: old.game,
                });
            show(
                signal === 'game' || signal === 'opening'
                    ? { act: 'pull' }
                    : reaction(old, next),
            );
        }
    },
    { flush: 'post' },
);
watch(
    [
        () => props.room.occupied,
        () => props.room.setupRevision,
        () => props.room.party?.id,
        () => props.game?.id,
        () => props.connected,
        () => props.quiet,
    ],
    (_, prev, cleanup) => {
        if (
            !props.connected ||
            !props.quiet ||
            props.game ||
            props.room.party ||
            !props.room.occupied
        )
            return;
        const timer = setTimeout(() => show({ act: 'nap' }), 45000);
        cleanup(() => clearTimeout(timer));
    },
    { immediate: true },
);
onUnmounted(clear);
</script>
<template>
    <div ref="wing" class="presenter-wing" aria-hidden="true">
        <div v-if="current" class="spot" data-testid="presenter-act">
            <PresenterAct :key="take" :act="current.act" :look="look" />
        </div>
    </div>
</template>
<style scoped>
/* Share the flexible space between wordmark and QR without moving the controls. */
:global(.display-screen .room-header:has(.presenter-wing) > span:first-child) {
    order: -2;
    margin-right: 0;
}
.presenter-wing {
    order: -1;
    flex: 1;
    min-width: 0;
    container-type: inline-size;
    position: relative;
    pointer-events: none;
}
.spot {
    position: absolute;
    width: clamp(62px, 10dvh, 108px);
    aspect-ratio: 1;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -46%);
    z-index: 2;
}
/* The lobby has headroom above the invitation. Keep gameplay compact. */
@media (min-width: 1200px) and (min-height: 700px) {
    @container (width >= 240px) {
        :global(.display-screen[data-lobby] .presenter-wing .spot) {
            width: min(17dvh, 174px);
            transform: translate(-50%, -28%);
        }
    }
}
@container (width < 124px) {
    .spot {
        display: none;
    }
}
</style>
