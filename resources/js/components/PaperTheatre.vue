<script setup lang="ts">
import {
    computed,
    inject,
    nextTick,
    onMounted,
    onBeforeUnmount,
    ref,
    watch,
} from 'vue';
import {
    useDocumentVisibility,
    usePreferredReducedMotion,
    useResizeObserver,
} from '@vueuse/core';
import type { RoomState, GameState } from '@/types/rooms';
import { soundSettings } from '@/lib/soundscape';
import { cue, mode, stageFocus, type Cue } from '@/lib/theatre';

const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    connected: boolean;
    seconds: number;
}>();
// A hidden clock must not be disclosed by the lamps or a camera cue.
const countdown = computed(() => {
    const game = props.game;
    if (
        !game ||
        game.phase !== 'answer' ||
        (game.type !== 'quiz' && game.type !== 'blind_test') ||
        game.bonuses?.effects?.some((e) => e.kind === 'watch')
    )
        return Infinity;
    return game.bonuses?.clock?.frozenValue ?? props.seconds;
});
const sound = inject(soundSettings, undefined);
const set = computed(() =>
    props.room.party?.duel
        ? 'duel'
        : props.game?.phase !== 'results'
          ? props.game?.type
          : undefined,
);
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
let scene:
    ReturnType<typeof import('@/lib/paperScene').createScene> | undefined;
let context: WebGL2RenderingContext | null = null;
let disposed = false,
    low = false,
    slow = 0,
    last = 0,
    start = 0,
    frame = 0;
let turning = false,
    gameSet = 1;
let timer: ReturnType<typeof setTimeout>;
function clear() {
    clearTimeout(timer);
    action.value = null;
}
function paint(now: number) {
    if (!scene || disposed || visible.value !== 'visible') return;
    try {
        turning = scene.draw(
            action.value,
            reduced.value === 'reduce' ? 0 : now / 1000,
            reduced.value === 'reduce' ? 2 : (now - start) / 1000,
            low,
            set.value,
            props.game?.phase === 'reveal',
            countdown.value,
            sound?.media.value?.currentTime ?? 0,
            stageFocus(props.game),
            props.game?.type === 'drawing'
                ? props.game.round.canvas.at(-1)
                : undefined,
        );
    } catch {
        fail();
    }
}
function resize() {
    const el = canvas.value;
    if (!scene || !el || !el.clientHeight || !el.clientWidth) return;

    scene.resize(el.clientWidth, el.clientHeight, low);
    scene.layout(sceneMode.value, action.value, true);
    paint(performance.now());
}
function animate(now: number) {
    if (
        !turning &&
        sceneMode.value === 'quiet' &&
        !['blind_test', 'duel', 'drawing', 'tribunal'].includes(set.value ?? '')
    )
        return;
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
function section() {
    const party = props.room.party;
    if (sceneMode.value === 'podium' || party?.phase === 'break') return 2;
    if (party && party.mode !== 'free') return party.step % 2 ? 3 : 1;
    return props.game || party ? gameSet : 0;
}
let active = 0;
function resume(opening = false) {
    if (!scene || disposed) return;
    cancelAnimationFrame(frame);
    clear();
    active = section();
    const reveal =
        opening && !active && live.value && reduced.value !== 'reduce';
    scene.change(active, reveal ? performance.now() / 1000 : 0, reveal);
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
            alpha: true,
            antialias: false,
        });
        if (!context) return fail();
        const { createScene } = await import('@/lib/paperScene');
        if (disposed) return;
        scene = createScene(canvas.value, context);
        emit('ready');
        await nextTick();
        resume(true);
    } catch {
        fail();
    }
});
useResizeObserver(canvas, resize);
watch(countdown, () => {
    if (reduced.value === 'reduce' && live.value) paint(performance.now());
});
watch([live, reduced], () => resume());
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
        if (next.game && old.game && next.game.id !== old.game.id)
            gameSet = gameSet === 1 ? 3 : 1;
        const target = section();
        const switchSet = target !== active;
        if (switchSet) {
            active = target;
            scene.change(
                target,
                next.live && old.live && reduced.value !== 'reduce'
                    ? performance.now() / 1000
                    : 0,
            );
        }
        if (signal) {
            clear();
            start = performance.now();
            action.value = signal;
            timer = setTimeout(
                () => {
                    clear();
                    paint(performance.now());
                },
                signal === 'podium' ? 3800 : 2000,
            );
        }
        const propChanged =
            next.game?.type !== old.game?.type ||
            next.game?.phase !== old.game?.phase ||
            next.room.party?.duel?.stage !== old.room.party?.duel?.stage;
        if (
            (propChanged ||
                switchSet ||
                (mode(old) === 'quiet' && mode(next) !== 'quiet')) &&
            live.value &&
            reduced.value !== 'reduce'
        ) {
            cancelAnimationFrame(frame);
            last = performance.now();
            frame = requestAnimationFrame(animate);
        }
        if (
            propChanged ||
            switchSet ||
            signal ||
            mode(next) !== mode(old) ||
            next.room.players !== old.room.players ||
            next.game?.scores !== old.game?.scores
        ) {
            scene.layout(mode(next), signal);
            paint(performance.now());
        } else if (previous !== action.value) paint(performance.now());
    },
    { flush: 'post' },
);
</script>
<template>
    <div
        class="paper-stage"
        aria-hidden="true"
        :data-suspense="countdown <= 5 || undefined"
        :data-set="set"
        :data-scene="sceneMode"
        :data-cue="action"
    >
        <canvas ref="canvas" @webglcontextlost.prevent="fail" />
    </div>
</template>
