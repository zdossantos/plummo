<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { usePreferredReducedMotion } from '@vueuse/core';
import type { BonusLaunchEvent } from '@/lib/bonus-launch';
import type { RoomState } from '@/types/rooms';
import BonusImpact from './BonusImpact.vue';
import type { createBonusStage } from '@/lib/bonus-theatre';

const props = defineProps<{
    events: BonusLaunchEvent[];
    room: RoomState | null;
    theatre?: boolean;
}>();
const motion = usePreferredReducedMotion();
const failed = ref(false);
const enabled = computed(
    () => props.theatre && motion.value !== 'reduce' && !failed.value,
);
const canvas = ref<HTMLCanvasElement>();
const rendered = ref('');
let stage: ReturnType<typeof createBonusStage> | undefined;
function stop() {
    rendered.value = '';
    stage?.dispose();
    stage = undefined;
}
function fallback() {
    failed.value = true;
    stop();
}
watch(
    [canvas, () => props.events.map((event) => event.id).join(' ')],
    async ([el, ids], _, cleanup) => {
        const events = props.events;
        if (!el) {
            stop();
            return;
        }
        if (!events.length) {
            rendered.value = '';
            stage?.clear();
            return;
        }
        const start = performance.now();
        let cancelled = false;
        cleanup(() => {
            cancelled = true;
        });
        try {
            if (!stage) {
                const { createBonusStage } =
                    await import('@/lib/bonus-theatre');
                if (cancelled) return;
                stage = createBonusStage(el, fallback);
            }
            stage.show(events, start);
            rendered.value = ids;
        } catch {
            fallback();
        }
    },
    { flush: 'post' },
);
onBeforeUnmount(stop);
</script>
<template>
    <canvas
        v-if="enabled"
        v-show="rendered"
        ref="canvas"
        class="bonus-props"
        :data-props="rendered || undefined"
        aria-hidden="true"
        @webglcontextlost.prevent="fallback"
    />
    <BonusImpact
        v-for="event in events"
        :key="event.id"
        :event="event"
        :room="room"
    />
</template>
<style>
.bonus-props {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    background: radial-gradient(ellipse at 50% 52%, #32163a80, transparent 71%);
}
.bonus-props[data-props] ~ .bonus-impact .bonus-stage-scene {
    display: none;
}
</style>
