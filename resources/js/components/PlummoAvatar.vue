<script setup lang="ts">
import { expressionFor, type Mood } from '@/lib/plummo-expression';
import type { Personality } from '@/types/memories';
import { computed, useId } from 'vue';
import catalog from '../../../public/plummo/catalog.json';
import rig from '../../../public/plummo/rig.json';
import { usePlummoMotion } from '@/composables/usePlummoMotion';
import type { PlummoMotion } from '@/lib/plummo-motion';
import { composeAnimatedPlummo, composePlummo } from '@/lib/plummo';
const props = withDefaults(
    defineProps<{
        color?: string;
        accessories?: string[];
        label?: string;
        motion?: PlummoMotion;
        motionKey?: string;
        still?: boolean;
        face?: string;
        directed?: boolean;
        mood?: Mood;
        personality?: Personality;
    }>(),
    { color: 'violet', accessories: () => [], label: 'Plummo' },
);
const id = useId().replaceAll(':', '-');
const idleDelay =
    -(Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 47) /
    10;
const assets = import.meta.glob('../../../public/plummo/**/*.svg', {
    query: '?raw',
    import: 'default',
    eager: true,
});
const parts = Object.fromEntries(
    Object.entries(assets).map(([path, content]) => [
        path.replace('../../../public/plummo/', ''),
        content as string,
    ]),
);
const { active } = usePlummoMotion(
    () => props.motion,
    () => props.motionKey,
    () => props.personality,
    () =>
        !props.still &&
        !props.directed &&
        (!props.mood || props.mood === 'neutral') &&
        props.motion !== 'podium',
);
const svg = computed(() =>
    props.still
        ? composePlummo(props.color, props.accessories, catalog, parts, id)
        : composeAnimatedPlummo(
              props.color,
              props.accessories,
              catalog,
              parts,
              rig,
              id,
              true,
          ),
);
</script>
<template>
    <!-- Only repository-owned SVG layers are composed; user input never becomes markup. -->
    <!-- eslint-disable vue/no-v-html -- Only trusted repository SVG fragments are composed. -->
    <svg
        class="pointer-events-none overflow-visible"
        :data-plummo-motion="
            still || directed || mood === 'rest' ? undefined : active
        "
        :data-trait="personality"
        :data-expression="
            still
                ? undefined
                : (face ??
                  expressionFor(mood ?? 'neutral', personality, active))
        "
        :style="{ '--plummo-idle-delay': `${idleDelay}s` }"
        :data-plummo-key="motionKey"
        viewBox="0 0 512 512"
        role="img"
        :aria-label="label"
    >
        <g v-html="svg" />
        <slot />
    </svg>
    <!-- eslint-enable vue/no-v-html -->
</template>
