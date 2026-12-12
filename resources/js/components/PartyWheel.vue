<script setup lang="ts">
import { computed } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import {
    Cable,
    Speech,
    Brain,
    Music,
    Pencil,
    MessageSquare,
    Shapes,
    Gavel,
    VenetianMask,
    HandHeart,
    Fingerprint,
    Users,
    Link,
    Eye,
    House,
    CupSoda,
    Sparkles,
} from '@lucide/vue';
import type { PartyState } from '@/types/rooms';
import { useTranslations } from '@/composables/useTranslations';
import { wheelRemaining, wheelRotation } from '@/lib/party';
import PlummoAvatar from '@/components/PlummoAvatar.vue';

const props = defineProps<{ party: PartyState; serverNow: number }>();
const { t } = useTranslations('party');
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
const wheel = computed(() => props.party);
const icons: Record<string, typeof Brain> = {
    quiz: Brain,
    confession: Speech,
    connection: Cable,
    blind_test: Music,
    drawing: Pencil,
    phrase: MessageSquare,
    mini_games: Shapes,
    tribunal: Gavel,
    bluff: VenetianMask,
    social: Users,
    affinity: HandHeart,
    impostor: Fingerprint,
    chain: Link,
    memory: Brain,
    hide: Eye,
    count: House,
    cups: CupSoda,
};
const palette = [
    '#ffe277',
    '#ff9fbb',
    '#a3e6cf',
    '#bda0ff',
    '#99d4ff',
    '#ffbf8d',
];
const angle = computed(() => 360 / Math.max(1, wheel.value.options.length));
const turns = computed(() =>
    wheelRotation(wheel.value.options, wheel.value.choice),
);
const start = props.serverNow;
const endTime = computed(() =>
    wheel.value.deadline === null
        ? null
        : wheel.value.deadline - (wheel.value.mode === 'free' ? 0 : 2),
);
const elapsed = computed(() => 3 - wheelRemaining(endTime.value, start, false));
const spinning = computed(
    () =>
        !!turns.value &&
        wheelRemaining(endTime.value, props.serverNow, reduced.value) > 0,
);
</script>
<template>
    <div class="drawing-wheel" :data-spinning="spinning">
        <svg
            v-if="turns"
            class="disc"
            viewBox="-112 -116 224 232"
            aria-hidden="true"
        >
            <circle
                r="100"
                fill="#624184"
                stroke="#180f26"
                stroke-width="4"
                cy="4"
            />
            <circle r="100" fill="#9567e1" stroke="#180f26" stroke-width="3" />
            <circle
                v-for="i in 36"
                :key="i"
                r="2"
                cy="-95"
                :transform="`rotate(${i * 10})`"
                fill="#fff3ba"
            />
            <circle r="90" fill="#180f26" />
            <g
                class="spinner"
                :style="{ '--turn': turns + 'deg', '--delay': -elapsed + 's' }"
            >
                <g
                    v-for="(option, index) in wheel.options"
                    :key="option"
                    :transform="`rotate(${angle * index})`"
                >
                    <circle
                        r="60"
                        stroke-width="56"
                        fill="none"
                        :stroke="palette[index % palette.length]"
                        pathLength="360"
                        :stroke-dasharray="`${angle - 2} ${362 - angle}`"
                        :transform="`rotate(${-90 - angle / 2 + 1})`"
                    />
                    <component
                        :is="icons[option] ?? Sparkles"
                        x="-13"
                        y="-75"
                        width="26"
                        height="26"
                        stroke="#21182f"
                        :stroke-width="2.2"
                    />
                </g>
            </g>
            <circle r="31" fill="#fff7e6" stroke="#180f26" stroke-width="3" />
            <PlummoAvatar x="-28" y="-28" width="56" height="56" />
            <path
                d="M-11 -105 Q-11 -112 0 -112 T11 -105 L0 -78 Z"
                fill="#ff6379"
                stroke="#180f26"
                stroke-width="3"
                stroke-linejoin="round"
            />
        </svg>
        <PlummoAvatar v-else class="disc" />
        <div class="announcement" role="status">
            <p>{{ t(turns ? 'wheel' : 'only_choice') }}</p>
            <h1 :class="{ reveal: !spinning }">
                {{
                    spinning
                        ? t('spinning')
                        : wheel.choice
                          ? t('games.' + wheel.choice)
                          : t('empty')
                }}
            </h1>
            <slot v-if="!spinning" />
        </div>
    </div>
</template>
<style scoped>
.drawing-wheel {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    margin: auto 0;
    text-align: center;
}
.disc {
    width: min(74vw, 38dvh, 350px);
    flex: none;
    filter: drop-shadow(0 8px 0 #180f2670);
}
.announcement {
    display: grid;
    justify-items: center;
    gap: 10px;
    overflow-wrap: anywhere;
    min-width: 0;
}
.announcement p {
    font-weight: bold;
    letter-spacing: 0.07em;
    color: var(--primary);
    text-transform: uppercase;
}
.announcement h1 {
    font-size: clamp(23px, 6.6vw, 36px);
    line-height: 1.04;
}
.spinner {
    transform: rotate(var(--turn));
}
[data-spinning='true'] .spinner {
    animation: wheel-turn 3s cubic-bezier(0.16, 0.68, 0.18, 1) var(--delay) both;
}
@keyframes wheel-turn {
    from {
        transform: rotate(0);
    }
    to {
        transform: rotate(var(--turn));
    }
}
@keyframes wheel-reveal {
    from {
        transform: scale(0.88);
    }
    60% {
        transform: scale(1.05);
    }
    to {
        transform: scale(1);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .reveal {
        animation: wheel-reveal 0.38s ease-out;
    }
}
@media (prefers-reduced-motion: reduce) {
    .spinner {
        animation: none !important;
    }
}
@media (min-aspect-ratio: 6/5) {
    .drawing-wheel {
        flex-direction: row;
        gap: 5vw;
        text-align: left;
    }
    .disc {
        width: min(41vw, 54dvh);
    }
    .announcement {
        width: 42%;
        justify-items: start;
        gap: 2dvh;
    }
    .announcement p {
        font-size: clamp(14px, 1.8vw, 36px);
    }
    .announcement h1 {
        font-size: clamp(26px, min(5.1vw, 9dvh), 96px);
    }
}
</style>
