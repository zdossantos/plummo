<script setup lang="ts">
import type { Act } from '@/lib/presenterAct';
import PlummoAvatar from '@/components/PlummoAvatar.vue';

defineProps<{
    act: Act['act'];
    look: 'left' | 'right' | 'center';
}>();
</script>

<template>
    <div
        :key="act"
        class="act"
        :data-act="act"
        :data-look="look"
        aria-hidden="true"
    >
        <div class="cast">
            <PlummoAvatar :accessories="['bow-tie']" />
            <svg
                viewBox="0 0 512 512"
                stroke="#49317c"
                stroke-width="7"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="#ffda62"
            >
                <g v-if="act === 'pull'">
                    <path
                        d="M418 -480V344"
                        stroke="#ffe59e"
                        stroke-width="15"
                    />
                    <path
                        d="M418 302l14 27 31 5-23 23 5 31-27-15-28 15 6-31-23-23 31-5z"
                    />
                </g>
                <g v-if="act === 'popcorn'" transform="translate(0 25)">
                    <path
                        d="M296 346q-19-33 13-38 4-28 29-19 20-40 48-5 32-12 37 19 39-2 23 43Z"
                        fill="#fff1a7"
                    />
                    <path
                        d="M325 325q1-18 17-11m30-13q5 14 19 11m14 18q-8-13-19-6"
                        fill="none"
                        stroke="#efae46"
                    />
                    <path fill="#fff8e6" d="M290 346h158l-22 118H312Z" />
                    <path
                        stroke="none"
                        fill="#fa566a"
                        d="M297 350h23l15 110h-20Zm58 0h28l-3 110h-22Zm63 0h24l-19 110h-20Z"
                    />
                    <rect
                        x="283"
                        y="332"
                        width="172"
                        height="24"
                        rx="11"
                        fill="#fa566a"
                    />
                    <path
                        class="kernel"
                        d="M317 297q-18-9-5-23-1-18 17-13 12-6 14 10 16 17-4 23-5 15-22 3Z"
                    />
                </g>
                <g
                    v-else-if="act === 'bandage'"
                    transform="rotate(-23 187 190)"
                >
                    <rect
                        x="120"
                        y="168"
                        width="134"
                        height="44"
                        rx="22"
                        fill="#ffba82"
                    />
                    <rect
                        x="166"
                        y="168"
                        width="42"
                        height="44"
                        rx="5"
                        fill="#fff5dc"
                        stroke-width="4"
                    />
                    <path
                        d="M187 180v20m-10-10h20"
                        stroke="#ed5169"
                        stroke-width="9"
                    />
                    <path d="M144 186h1m83 6h1" />
                </g>
                <g v-else-if="act === 'nap'" fill="#fff6dc" stroke-width="6">
                    <path d="M364 132a40 40 0 1 1 30 18l-30 10 10-19Z" />
                    <path d="M388 95q-1-15 17-15" stroke="white" fill="none" />
                    <circle cx="345" cy="169" r="10" />
                </g>
                <g v-if="act === 'cheer' || act === 'bandage'" class="stars">
                    <path
                        d="M89 81q3 48 43 51-40 4-43 50-7-46-46-50 39-3 46-51Z"
                    />
                    <path
                        d="M412 62q0 32 34 37-34 2-34 36-4-34-35-36 31-5 35-37Z"
                    />
                </g>
                <path
                    v-else-if="act === 'peek'"
                    d="M412 120l18-43m-3 58 42-24"
                    stroke="#ffda62"
                    stroke-width="15"
                />
            </svg>
        </div>
    </div>
</template>

<style scoped>
.act {
    pointer-events: none;
    width: 100%;
    height: 100%;
    --gaze: 0px;
    --lean: 0deg;
}
[data-look='left'] {
    --gaze: -9px;
    --lean: -8deg;
}
[data-look='right'] {
    --gaze: 8px;
    --lean: 8deg;
}
.cast {
    position: relative;
    width: 100%;
    height: 100%;
    transform-origin: 50% 90%;
    filter: drop-shadow(0 2px 0 #49317c55);
}
.cast > svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
.act :deep([data-plummo-part^='iris-']) {
    translate: var(--gaze) -5px;
    scale: 0.85;
}
[data-act='peek'] .cast {
    rotate: var(--lean);
}
[data-act='peek'] :deep([data-plummo-part='brow-right']) {
    translate: 0 -18px;
    rotate: 14deg;
}
[data-act='peek'] :deep([data-plummo-part='mouth']) {
    scale: 0.7 0.5;
}
[data-act='cover'] :deep([data-plummo-part='arm-left']) {
    --hide: translate(47px, -31px) rotate(127deg);
    transform: var(--hide);
}
[data-act='cover'] :deep([data-plummo-part='arm-right']) {
    --hide: translate(-45px, -26px) rotate(-127deg);
    transform: var(--hide);
}
[data-act='cover'] :deep([data-plummo-part='mouth']) {
    scale: 0.5 0.7;
}
[data-act='cheer'] :deep([data-plummo-part='arm-left']) {
    rotate: 58deg;
}
[data-act='cheer'] :deep([data-plummo-part='arm-right']) {
    rotate: -58deg;
}
[data-act='cheer'] :deep([data-plummo-part='mouth']) {
    scale: 1.3;
}
[data-act='nap'] .cast {
    rotate: 10deg;
    scale: 1 0.91;
}
[data-act='nap'] :deep([data-plummo-part='eye-left']),
:is([data-act='nap'], [data-act='bandage'])
    :deep([data-plummo-part='eye-right']) {
    scale: 1 0.1;
}
[data-act='nap'] :deep([data-plummo-part='mouth']) {
    scale: 0.54 0.55;
}
[data-act='bandage'] .cast {
    rotate: -8deg;
}
[data-act='bandage'] :deep([data-plummo-part='arm-left']) {
    rotate: 94deg;
}
[data-act='bandage'] :deep([data-plummo-part='mouth']) {
    scale: 1 0.24;
}
[data-act='popcorn'] :deep([data-plummo-part='arm-right']) {
    rotate: 52deg;
}
@media (prefers-reduced-motion: no-preference) {
    .act {
        animation: curtain 3s ease-in-out both;
    }
    [data-act='peek'] .cast {
        animation: lean 3s ease both;
    }
    [data-act='cover'] :deep([data-plummo-part^='arm-']) {
        animation: hide 3s ease both;
    }
    [data-act='cheer'] .cast {
        animation: hop 0.8s 0.35s ease-in-out 2;
    }
    .stars {
        transform-origin: center;
        animation: sparkle 0.7s ease-in-out alternate 4;
    }
    [data-act='nap'] .cast {
        animation: snooze 2.4s ease-in-out;
    }
    [data-act='bandage'] .cast {
        animation: wobble 0.55s 0.3s ease-in-out 3;
    }
    .kernel {
        animation: toss 1s 0.35s ease-in-out 2 both;
    }
}
@keyframes curtain {
    0%,
    100% {
        opacity: 0;
        transform: translateY(36%) scale(0.6);
    }
    10%,
    87% {
        opacity: 1;
        transform: translateY(-2%) scale(1.03);
    }
    15%,
    82% {
        transform: none;
    }
}
@keyframes lean {
    0%,
    19%,
    78%,
    100% {
        rotate: 0deg;
    }
    30%,
    65% {
        rotate: var(--lean);
    }
}
@keyframes hide {
    0%,
    13%,
    80%,
    100% {
        transform: none;
    }
    25%,
    67% {
        transform: var(--hide);
    }
}
@keyframes hop {
    15%,
    82% {
        transform: scale(1.08, 0.88);
    }
    45% {
        transform: translateY(-10%) scale(0.94, 1.05);
    }
}
@keyframes sparkle {
    50% {
        transform: scale(0.88);
    }
}
@keyframes snooze {
    50% {
        transform: rotate(4deg) scale(1.04, 0.94);
    }
}
@keyframes wobble {
    50% {
        transform: rotate(12deg);
    }
}
@keyframes toss {
    0%,
    15% {
        opacity: 0;
        transform: translate(21px, 34px);
    }
    36% {
        opacity: 1;
        transform: translate(-30px, -32px);
    }
    62%,
    100% {
        opacity: 0;
        transform: translate(-80px, -1px);
    }
}
@media (prefers-reduced-motion: no-preference) {
    [data-act='pull'] .cast {
        animation: tug 0.9s ease-in-out;
    }
}
@keyframes tug {
    35% {
        translate: 0 12%;
        rotate: 5deg;
    }
}
</style>
