<script setup lang="ts">
import type { Personality } from '@/types/memories';
import { podiumDelay } from '@/lib/studio';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import type { Player } from '@/types/rooms';
defineProps<{
    personalities?: Record<number, Personality>;
    winners: (Player & { rank?: number })[];
    motionKey?: string;
}>();
const { t } = useTranslations('rooms');
</script>
<template>
    <div v-if="winners.length" class="podium" role="status">
        <div
            v-for="(player, index) in [winners[0], winners[1], winners[2]]"
            :key="player?.id ?? `empty-${index}`"
            class="podium-place"
            :data-rank="player ? (player.rank ?? index + 1) : undefined"
            :class="'podium-slot-' + (index + 1)"
            :style="{
                order: [1, 0, 2][index],
                '--arrival': podiumDelay(player?.rank ?? index + 1) + 'ms',
            }"
            :data-testid="player ? 'winner-avatar' : undefined"
        >
            <PlummoAvatar
                v-if="player"
                :color="player.color"
                :accessories="player.accessories"
                :label="player.name"
                :personality="personalities?.[player.id]"
                mood="win"
                :motion="motionKey ? 'podium' : undefined"
                :motion-key="motionKey"
            />
            <span v-else class="podium-empty" aria-hidden="true" />
            <div class="podium-step">
                <p v-if="player" class="text-summary podium-name">
                    {{ player.name }}
                </p>
                <strong>{{ player?.rank ?? index + 1 }}</strong>
                <span v-if="player">{{ player.score }} {{ t('score') }}</span>
            </div>
        </div>
    </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .tv-stage .podium-place:has(> svg) {
        animation: rise-place 0.4s cubic-bezier(0.15, 0.85, 0.35, 1.12)
            var(--arrival) backwards;
    }
}
@keyframes rise-place {
    from {
        opacity: 0;
        translate: 0 12%;
    }
}
</style>
