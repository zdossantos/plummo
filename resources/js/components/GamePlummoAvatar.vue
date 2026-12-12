<script setup lang="ts">
import { computed } from 'vue';
import type { Personality } from '@/types/memories';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useGamePlummoMotion } from '@/composables/usePlummoMotion';
import type { GameState, Player } from '@/types/rooms';
const props = defineProps<{
    game: GameState | null;
    player: Player;
    connected: boolean;
    personality?: Personality;
}>();
const event = useGamePlummoMotion(
    () => props.game,
    () => props.player.id,
    () => props.connected,
);
const pose = computed(() => {
    if (!props.personality || !props.connected) return;
    if (!props.game) return 'hello';
    const { phase, round } = props.game;
    if (
        phase !== 'reveal' ||
        !Object.values(round.awards).some((points) => points > 0)
    )
        return;
    return round.awards[props.player.id] > 0 ? 'win' : 'miss';
});
</script>
<template>
    <PlummoAvatar
        :color="player.color"
        :accessories="player.accessories"
        :label="player.name"
        :motion="event.motion"
        :data-personality="pose && personality"
        :data-pose="pose"
        :motion-key="event.key"
    />
</template>

<style scoped>
[data-personality] {
    transform-origin: 50% 90%;
    rotate: var(--tilt);
    scale: var(--size);
}
[data-personality='shy'] {
    --tilt: -6deg;
    --size: 0.92;
}
[data-personality='joker'] {
    --tilt: 10deg;
    --size: 0.98;
}
[data-personality='star'] {
    --tilt: 4deg;
    --size: 1.05;
}
[data-pose='win'] {
    rotate: calc(var(--tilt) * -1);
    scale: calc(var(--size) + 0.05);
}
[data-pose='miss'] {
    rotate: calc(var(--tilt) * 0.5);
    scale: calc(var(--size) - 0.08);
}
@media (prefers-reduced-motion: no-preference) {
    [data-personality] {
        transition:
            rotate 350ms ease-out,
            scale 350ms ease-out;
    }
}
</style>
