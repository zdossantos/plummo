<script setup lang="ts">
import { computed } from 'vue';
import { Mic, MicOff, X } from '@lucide/vue';
import {
    PopoverClose,
    PopoverContent,
    PopoverPortal,
    PopoverRoot,
    PopoverTrigger,
} from 'reka-ui';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import type { Mouth } from '@/lib/presenterMouth';
import { presenterExpression } from '@/lib/presenterExpression';

const props = defineProps<{
    line: string | null;
    lineId: string | null;
    mouth: Mouth;
}>();
const levels = ['off', 'quiet', 'normal', 'wild'] as const;
const level = defineModel<(typeof levels)[number]>('level', { required: true });
const volume = defineModel<number>('volume', { required: true });
const { t } = useTranslations('rooms');
const muted = computed(() => level.value === 'off' || volume.value === 0);

const expression = computed(() => presenterExpression(props.lineId));
</script>

<template>
    <PopoverRoot>
        <PopoverTrigger
            type="button"
            data-testid="presenter-settings"
            class="presenter-trigger"
            :aria-label="t('presenter_settings')"
            :title="t('presenter_settings')"
        >
            <MicOff v-if="muted" aria-hidden="true" />
            <Mic v-else aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPortal>
            <PopoverContent
                align="end"
                :side-offset="10"
                :collision-padding="12"
                class="presenter-settings"
                :aria-label="t('presenter_settings')"
            >
                <div class="flex items-center justify-between">
                    <h2 class="text-xl text-primary">
                        {{ t('presenter_settings') }}
                    </h2>
                    <PopoverClose :aria-label="t('presenter_close')">
                        <X aria-hidden="true" />
                    </PopoverClose>
                </div>
                <label>
                    {{ t('presenter_frequency') }}
                    <select v-model="level" data-testid="presenter-level">
                        <option
                            v-for="value in levels"
                            :key="value"
                            :value="value"
                        >
                            {{ t('presenter_' + value) }}
                        </option>
                    </select>
                </label>
                <label>
                    <span class="flex justify-between">
                        {{ t('presenter_volume') }}
                        <span aria-hidden="true"
                            >{{ Math.round(volume * 100) }} %</span
                        >
                    </span>
                    <input
                        v-model.number="volume"
                        data-testid="presenter-volume"
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        :aria-label="t('presenter_volume')"
                        :aria-valuetext="Math.round(volume * 100) + ' %'"
                        :disabled="level === 'off'"
                    />
                </label>
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
    <div
        v-if="line"
        role="status"
        data-testid="presenter-caption"
        class="presenter-caption"
        lang="fr"
    >
        <PlummoAvatar
            aria-hidden="true"
            data-testid="presenter-avatar"
            :data-expression="expression.face"
            :motion="expression.motion"
            :motion-key="lineId ?? line"
            :accessories="['bow-tie', 'microphone']"
            :style="{ '--lips': mouth.width, '--jaw': mouth.height }"
        />
        <p>{{ line }}</p>
    </div>
</template>

<style>
.presenter-trigger {
    display: grid;
    place-items: center;
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: var(--primary);
    background: var(--card);
}
.presenter-trigger svg {
    width: 20px;
}
.presenter-trigger:hover,
.presenter-trigger[aria-expanded='true'] {
    background: var(--primary);
    color: var(--ink);
}
.presenter-settings {
    display: grid;
    gap: 14px;
    width: min(295px, calc(100vw - 24px));
    max-height: var(--reka-popover-content-available-height);
    overflow: auto;
    padding: 18px;
    border: 2px solid var(--edge);
    border-radius: 20px;
    background: var(--card);
    color: var(--foreground);
    box-shadow: 0 6px var(--edge);
    z-index: 100;
}
.presenter-settings label {
    display: grid;
    gap: 5px;
    font-weight: bold;
}
.presenter-settings input[type='range'] {
    padding: 0;
    height: 28px;
    accent-color: var(--primary);
}

/* Captions occupy the wordmark slot, never the game or the player dock. */
.display-screen .room-header:has(.presenter-caption) > span:first-child {
    display: none;
}
.display-screen .room-header:has(.presenter-caption) .screen-session {
    flex: none;
    margin-right: 0;
    transform: none;
}
.display-screen .room-header:has(.presenter-caption) .progress-label {
    max-width: 22vw;
}
.presenter-caption {
    order: -1;
    flex: 1 1 45%;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    pointer-events: none;
}
.presenter-caption svg {
    flex: none;
    width: clamp(44px, 7dvh, 72px);
}
.presenter-caption p {
    position: relative;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 0 3px var(--edge);
    border-radius: 16px;
    padding: 5px 14px;
    font:
        550 clamp(15px, 1.35vw, 26px) / 1.1 Fredoka,
        sans-serif;
    text-wrap: balance;
}
.presenter-caption p::before {
    content: '';
    position: absolute;
    top: 50%;
    left: -9px;
    border: solid transparent;
    border-width: 7px 10px 7px 0;
    border-right-color: var(--paper);
    transform: translateY(-50%);
}
/* Static features use the SVG pivots independently of gesture transforms. */
.presenter-caption [data-expression='warm'] [data-plummo-part^='brow-'] {
    translate: 0 -9px;
}
.presenter-caption [data-expression='focused'] [data-plummo-part='brow-left'] {
    rotate: 18deg;
}
.presenter-caption [data-expression='focused'] [data-plummo-part='brow-right'] {
    rotate: -18deg;
}
.presenter-caption [data-expression='curious'] [data-plummo-part='brow-right'] {
    translate: 0 -15px;
    rotate: 15deg;
}
.presenter-caption [data-expression='curious'] [data-plummo-part^='iris-'] {
    translate: 7px 0;
}
.presenter-caption [data-expression='surprised'] [data-plummo-part^='brow-'] {
    translate: 0 -16px;
}
.presenter-caption [data-expression='surprised'] [data-plummo-part^='iris-'] {
    scale: 0.72;
}
.presenter-caption [data-expression='playful'] [data-plummo-part='eye-left'] {
    scale: 1 0.15;
    rotate: -8deg;
}
.presenter-caption
    [data-expression='proud']
    :is([data-plummo-part='eye-left'], [data-plummo-part='eye-right']) {
    scale: 1 0.65;
}
.presenter-caption [data-expression='proud'] [data-plummo-part='mouth'] {
    scale: 1.2 1;
}
.presenter-caption [data-expression='rivalry'] [data-plummo-part='brow-left'] {
    rotate: 22deg;
}
.presenter-caption [data-expression='rivalry'] [data-plummo-part='brow-right'] {
    translate: 0 -12px;
}
.presenter-caption [data-expression='rivalry'] [data-plummo-part^='iris-'] {
    translate: 10px 0;
}
.presenter-caption [data-expression='comeback'] [data-plummo-part^='brow-'] {
    translate: 0 -18px;
}
.presenter-caption [data-expression='comeback'] [data-plummo-part^='iris-'] {
    translate: 0 -8px;
}
.presenter-caption [data-expression='comeback'] [data-plummo-part='mouth'] {
    scale: 1.25 1;
}
@media (prefers-reduced-motion: no-preference) {
    .presenter-caption [data-expression] [data-plummo-part='mouth'] {
        animation: none;
        transform: scale(var(--lips), var(--jaw));
        transition: transform 45ms ease-out;
    }
}
@media (max-width: 760px) {
    .display-screen .room-header:has(.presenter-trigger) {
        flex-wrap: wrap;
        row-gap: 6px;
    }
    .display-screen .room-header:has(.presenter-trigger) > span:first-child {
        display: none;
    }
    .display-screen .room-header:has(.presenter-trigger) .screen-session {
        gap: 5px;
        font-size: 19px;
        transform: none;
    }
    .display-screen .room-header:has(.presenter-trigger) > small,
    .display-screen .room-header:has(.presenter-trigger) .progress-label {
        flex: 1 1 4em;
        text-align: center;
        max-width: none;
    }
    .presenter-caption {
        order: 1;
        flex-basis: 100%;
    }
}
</style>
