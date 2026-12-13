<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import {
    useDocumentVisibility,
    usePreferredReducedMotion,
    useResizeObserver,
} from '@vueuse/core';
import type { RoomState, GameState } from '@/types/rooms';
import { cue, mode, type Cue } from '@/lib/theatre';

const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    connected: boolean;
}>();
const emit = defineEmits<{ ready: []; failed: [] }>();
const canvas = ref<HTMLCanvasElement>();
const visible = useDocumentVisibility();
const reduced = usePreferredReducedMotion();
const sceneMode = computed(() => mode(props));
const live = computed(
    () =>
        visible.value === 'visible' &&
        props.connected &&
        !['paused', 'resuming'].includes(props.game?.phase ?? ''),
);
const action = ref<Cue>(null);
const door = ref(0);
let anchor: Element | null = null;
function positionDoor() {
    const rect = anchor?.getBoundingClientRect();
    if (rect?.width)
        door.value = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
}
let scene:
    ReturnType<typeof import('@/lib/paperScene').createScene> | undefined;
let context: WebGL2RenderingContext | null = null;
let disposed = false,
    low = false,
    slow = 0,
    last = 0,
    start = 0,
    frame = 0;
let timer: ReturnType<typeof setTimeout>;
function clear() {
    clearTimeout(timer);
    action.value = null;
    anchor = null;
}
function paint(now: number) {
    if (!scene || disposed || visible.value !== 'visible') return;
    try {
        scene.draw(
            sceneMode.value,
            action.value,
            reduced.value === 'reduce' ? 0 : now / 1000,
            reduced.value === 'reduce' ? 1 : (now - start) / 1000,
            low,
        );
    } catch {
        fail();
    }
}
function resize() {
    const el = canvas.value;
    if (!scene || !el || !el.clientHeight || !el.clientWidth) return;
    if (action.value) positionDoor();
    scene.resize(el.clientWidth, el.clientHeight, low);
    paint(performance.now());
}
function animate(now: number) {
    const delta = now - last;
    if (delta >= 1000 / 30 - 1) {
        if (delta > (low ? 80 : 48) && delta < 1000) slow++;
        else slow = Math.max(0, slow - 1);
        if (slow >= 40) {
            if (low) return fail();
            low = true;
            slow = 0;
            resize();
        }
        last = Math.max(last + 1000 / 30, now - 8);
        paint(now);
    }
    if (!disposed) frame = requestAnimationFrame(animate);
}
function resume() {
    if (!scene || disposed) return;
    cancelAnimationFrame(frame);
    clear();
    last = performance.now();
    resize();
    if (live.value && reduced.value !== 'reduce')
        frame = requestAnimationFrame(animate);
}
function stop() {
    disposed = true;
    cancelAnimationFrame(frame);
    clear();
    scene?.dispose();
    if (context && !context.isContextLost())
        context.getExtension('WEBGL_lose_context')?.loseContext();
    context = null;
    scene = undefined;
}
function fail() {
    if (disposed) return;
    stop();
    emit('failed');
}
onBeforeUnmount(stop);
onMounted(async () => {
    try {
        if (!canvas.value) return;
        context = canvas.value.getContext('webgl2', {
            alpha: false,
            antialias: false,
        });
        if (!context) return fail();
        const { createScene } = await import('@/lib/paperScene');
        if (disposed) return;
        scene = createScene(canvas.value, context);
        resume();
        if (!disposed) emit('ready');
    } catch {
        fail();
    }
});
useResizeObserver(canvas, resize);
watch([live, reduced], resume);
watch(
    () => ({ room: props.room, game: props.game, live: live.value }),
    (next, old) => {
        if (!scene) return;
        const previous = action.value;
        if (
            !next.live ||
            !old.live ||
            next.game?.phase !== old.game?.phase ||
            next.game?.id !== old.game?.id ||
            next.game?.round.number !== old.game?.round.number ||
            next.room.setupRevision !== old.room.setupRevision ||
            next.room.party?.phase !== old.room.party?.phase
        )
            clear();
        const signal = next.live && old.live ? cue(old, next) : null;
        if (signal) {
            clear();
            start = performance.now();
            action.value = signal;
            if (signal === 'enter' || signal === 'leave') {
                const newcomer = next.room.players.find(
                    (p) =>
                        p.status === 'connected' &&
                        !old.room.players.some((o) => o.id === p.id),
                );
                anchor = document.querySelector(
                    newcomer
                        ? '[data-dock-player="' + newcomer.id + '"]'
                        : '.player-cast',
                );
                positionDoor();
            }
            timer = setTimeout(() => {
                clear();
                paint(performance.now());
            }, 2000);
        }
        if (
            (reduced.value === 'reduce' || !live.value) &&
            (signal || mode(next) !== mode(old) || previous !== action.value)
        )
            paint(performance.now());
    },
    { flush: 'post' },
);
</script>
<template>
    <div
        class="paper-stage"
        aria-hidden="true"
        :data-scene="sceneMode"
        :data-cue="action"
    >
        <canvas ref="canvas" @webglcontextlost.prevent="fail" />
        <div
            v-if="action === 'enter' || action === 'leave'"
            class="paper-door"
            :style="{ left: door + '%' }"
        ></div>
    </div>
</template>
