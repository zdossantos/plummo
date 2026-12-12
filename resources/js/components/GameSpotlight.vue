<script setup lang="ts">
import { computed } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import type { GameType } from '@/types/rooms';
const props = defineProps<{ type: GameType }>();
const cast: Record<GameType, [string, string, string]> = {
    quiz: ['honey', 'round-glasses', 'bow-tie'],
    blind_test: ['blue', 'sunglasses', 'microphone'],
    drawing: ['pink', 'beanie', 'paintbrush'],
    phrase: ['green', 'top-hat', 'monocle'],
    mini_games: ['violet', 'cap', 'maraca'],
    tribunal: ['slate', 'moustache', 'tie'],
    bluff: ['pink', 'pirate-hat', 'pirate-patch'],
    social: ['honey', 'bucket-hat', 'fan'],
    affinity: ['pink', 'heart-glasses', 'flower'],
    impostor: ['slate', 'cowboy-hat', 'sunglasses'],
    connection: ['blue', 'wizard-hat', 'wand'],
    confession: ['violet', 'flower', 'microphone'],
    chain: ['green', 'cap', 'balloon'],
};
const costume = computed(() => cast[props.type]);
</script>
<template>
    <div class="spotlight" aria-hidden="true">
        <svg viewBox="0 0 360 170" fill="none" class="spotlight-art">
            <path
                d="M22 135Q175 8 338 122L258 116 313 141 189 133 64 148 105 125Z"
                fill="currentColor"
                opacity=".19"
            />
            <ellipse
                cx="180"
                cy="148"
                rx="105"
                ry="12"
                fill="#180f26"
                opacity=".64"
            />
            <g stroke="#180f26" stroke-linejoin="round" stroke-width="3">
                <path
                    fill="currentColor"
                    d="M78 26 88 46 109 43 94 61 103 80 82 71 67 86 69 64 49 56 70 50Z"
                />
                <path
                    fill="#f1b5c8"
                    d="m274 76 10 18 20 3-17 11 1 19-15-13-19 6 9-17-10-15 18 4Z"
                />
                <path
                    fill="#b7e1c3"
                    d="m267 19 4 14 14 4-14 4-4 14-4-14-14-4 14-4Z"
                />
            </g>
            <g stroke-linecap="round" stroke-width="6">
                <path stroke="#b7e1c3" d="m39 94 9 10m263-44 10-5" />
                <path stroke="#f1b5c8" d="m116 14 3 8M32 36l8 3" />
                <path
                    stroke="#efe681"
                    d="m232 21 5-10M83 115l-5 9m243-34 5 4"
                />
            </g>
        </svg>
        <PlummoAvatar
            :key="type"
            :color="costume[0]"
            :accessories="costume.slice(1)"
            class="spotlight-star"
        />
    </div>
</template>
<style scoped>
.spotlight {
    position: relative;
    flex: none;
    pointer-events: none;
    align-self: center;
    width: 100%;
    height: clamp(104px, 20dvh, 210px);
    color: var(--game-tint, #efe681);
}
.spotlight-art,
.spotlight-star {
    position: absolute;
    inset: 0;
    margin: auto;
    height: 100%;
    width: 100%;
}
.spotlight-star {
    height: 94%;
    transform: rotate(-7deg);
}
@media (max-height: 710px) {
    .spotlight {
        height: 94px;
    }
}
@media (max-height: 615px) {
    .spotlight {
        display: none;
    }
}
</style>
