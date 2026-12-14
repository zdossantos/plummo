<script setup lang="ts">
import { ref, watchEffect } from 'vue';
import type { Scene } from '@/lib/cast';
const props = defineProps<{ scene: Scene }>();
const arc = ref('');
watchEffect(
    (cleanup) => {
        const { actor, target } = props.scene;
        const seat = (id?: number) =>
            document.querySelector(
                '[data-dock-player="' + id + '"] svg[data-expression]',
            );
        const a = seat(actor),
            b = seat(target);
        arc.value = '';
        if (!a || !b || a === b) return;
        const measure = () => {
            const x = a.getBoundingClientRect(),
                y = b.getBoundingClientRect();
            const start = x.left + x.width / 2,
                end = y.left + y.width / 2;
            arc.value =
                'M' +
                start +
                ' ' +
                (x.top + x.height * 0.7) +
                ' Q' +
                (start + end) / 2 +
                ' ' +
                (Math.min(x.top, y.top) - 20) +
                ' ' +
                end +
                ' ' +
                (y.top + y.height * 0.7);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(a);
        observer.observe(b);
        window.addEventListener('resize', measure);
        cleanup(() => {
            observer.disconnect();
            window.removeEventListener('resize', measure);
        });
    },
    { flush: 'post' },
);
</script>
<template>
    <Teleport to="body"
        ><svg v-if="arc" aria-hidden="true" class="cast-link">
            <path
                :d="arc"
                fill="none"
                stroke="#fff1a1"
                stroke-width="4"
                stroke-linecap="round"
                stroke-dasharray="3 9"
            />
            <g
                :key="scene.kind"
                :style="{ offsetPath: 'path(&quot;' + arc + '&quot;)' }"
            >
                <path
                    v-if="scene.kind === 'pass'"
                    d="M-15 -11H15V11H-15Z M-15 -11L0 2L15 -11"
                    fill="#ffefcd"
                    stroke="#724186"
                    stroke-width="2"
                />
                <path
                    v-else
                    d="M0 -16L5 -5L16 0L5 5L0 16L-5 5L-16 0L-5 -5Z"
                    fill="#ffd43f"
                    stroke="white"
                    stroke-width="3"
                />
            </g></svg
    ></Teleport>
</template>
