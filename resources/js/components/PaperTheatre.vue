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
const stroke = computed(() =>
    props.game?.type === 'drawing' && props.game.phase === 'drawing'
        ? props.game.round.canvas.at(-1)
        : undefined,
);
let brushStart = -Infinity;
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
const lobby = computed(() => sceneMode.value === 'forest');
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
// Only advance the lobby props during a cue, never on a presence refresh.
let lobbyTime = 0;
let until = 0;
let timer: ReturnType<typeof setTimeout>;
function clear() {
    if (action.value && lobby.value)
        lobbyTime += (performance.now() - start) / 1000;
    clearTimeout(timer);
    action.value = null;
}
function paint(now: number) {
    if (!scene || disposed || visible.value !== 'visible') return;
    try {
        const time = lobby.value
            ? lobbyTime + (action.value ? (now - start) / 1000 : 0)
            : now / 1000;
        scene.draw(
            action.value,
            reduced.value === 'reduce' ? 0 : time,
            reduced.value === 'reduce' ? 2 : (now - start) / 1000,
            low,
            set.value,
            props.game?.phase === 'reveal',
            countdown.value,
            sound?.media.value?.currentTime ?? 0,
            stageFocus(props.game),
            {
                swing:
                    reduced.value === 'reduce' || low
                        ? 0
                        : Math.sin(
                              Math.PI *
                                  Math.min(
                                      1,
                                      Math.max(0, now - brushStart) / 330,
                                  ),
                          ),
                color:
                    reduced.value === 'reduce' || low
                        ? undefined
                        : stroke.value?.color,
            },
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
        now > until &&
        !action.value &&
        !(
            set.value === 'blind_test' &&
            sound?.media.value &&
            !sound.media.value.paused
        )
    ) {
        // A slow frame can skip the last few degrees of the brush swing.
        if (last < brushStart + 330 && set.value === 'drawing') paint(now);
        return;
    }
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
    switch (set.value) {
        case 'drawing':
        case 'chain':
        case 'blind_test':
        case 'connection':
            return 3;
        case 'bluff':
        case 'impostor':
        case 'confession':
            return 2;
        default:
            return props.game || party ? 1 : 0;
    }
}
function wake(duration = 900, painting = false) {
    cancelAnimationFrame(frame);
    if (
        !live.value ||
        reduced.value === 'reduce' ||
        (lobby.value && !action.value)
    )
        return;
    if (
        sceneMode.value === 'quiet' &&
        !action.value &&
        set.value !== 'duel' &&
        set.value !== 'blind_test' &&
        !painting &&
        set.value !== 'tribunal'
    )
        return;
    const now = performance.now();
    until = now + duration;
    if (last < now - 100) last = now;
    frame = requestAnimationFrame(animate);
}
let active = 0;
function resume() {
    if (!scene || disposed) return;
    cancelAnimationFrame(frame);
    clear();
    active = section();
    scene.change(active);
    observePanels();
    resize();
    wake();
}
const panels = new ResizeObserver(() => {
    if (!scene) return;
    scene.layout(sceneMode.value, null);
    paint(performance.now());
});
function observePanels() {
    panels.disconnect();
    canvas.value
        ?.closest('.display-screen')
        ?.querySelectorAll(
            '.drawing-scene .drawing-surface, .tribunal-lectern, .drawing-artist, .game-timer, .tribunal-question, .game-question, .drawing-guesses, .player-cast, .mini-house-stage, .connection-seat, .social-card, .affinity-portrait, .secret-paper, .bluff-wait h2, .mini-cast-member, .relay span, .chain-strip article, .faceoff:not(.crowd) figure > svg',
        )
        .forEach((el) => panels.observe(el));
}
function stop() {
    panels.disconnect();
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
            antialias: true,
        });
        if (!context) return fail();
        const { createScene } = await import('@/lib/paperScene');
        if (disposed) return;
        scene = createScene(canvas.value, context);
        emit('ready');
        await nextTick();
        resume();
    } catch {
        fail();
    }
});
useResizeObserver(canvas, resize);
watch(
    () => stroke.value?.id,
    (id) => {
        if (!live.value || low || reduced.value === 'reduce') return;
        if (id === undefined) {
            brushStart = -Infinity;
            if (props.game?.phase === 'drawing') paint(performance.now());
            return;
        }
        brushStart = performance.now();
        wake(370, true);
    },
);
watch([live, reduced], () => resume());
watch(
    () => ({
        room: props.room,
        game: props.game,
        live: live.value,
        clock: countdown.value,
    }),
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
        const target = section();
        const switchSet = target !== active;
        if (switchSet) {
            active = target;
            scene.change(target);
        }
        if (signal) {
            clear();
            start = performance.now();
            action.value = signal;
            timer = setTimeout(() => {
                clear();
                paint(performance.now());
            }, 2000);
        }
        const propChanged =
            next.game?.type !== old.game?.type ||
            next.game?.phase !== old.game?.phase ||
            next.room.party?.duel?.stage !== old.room.party?.duel?.stage;
        if (
            propChanged ||
            switchSet ||
            next.game?.round.number !== old.game?.round.number ||
            (next.game?.type === 'drawing' &&
                old.game?.type === 'drawing' &&
                next.game.round.revision !== old.game.round.revision)
        )
            observePanels();
        if (signal || propChanged || switchSet) wake();
        if (
            propChanged ||
            switchSet ||
            signal ||
            mode(next) !== mode(old) ||
            stageFocus(next.game) !== stageFocus(old.game) ||
            (set.value !== 'drawing' &&
                ((next.room.players !== old.room.players &&
                    (next.room.players.length || old.room.players.length)) ||
                    next.game?.scores !== old.game?.scores))
        ) {
            scene.layout(mode(next), signal);
            paint(performance.now());
        } else if (previous !== action.value || next.clock !== old.clock) {
            paint(performance.now());
            if (set.value === 'quiz') wake(420);
        }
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
        :data-live="live || undefined"
        :data-cue="action"
    >
        <canvas ref="canvas" @webglcontextlost.prevent="fail" />
        <i class="lobby-light" />
        <i class="lobby-light" />
    </div>
</template>
