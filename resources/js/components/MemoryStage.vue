<script setup lang="ts">
import { computed } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import { shownAward } from '@/lib/memories';
import type { GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    game?: GameState | null;
    serverNow: number;
}>();
const { t } = useTranslations('memories');
const award = computed(() => shownAward(props.room.memories, props.serverNow));
const line = computed(() => {
    const prize = award.value;
    if (!prize) return '';
    const participants = props.room.players.filter((player) =>
        prize.ids.includes(player.id),
    );
    if (participants.length !== prize.ids.length) return '';
    const names = participants.map((p) => p.name).join(', ');
    return t(
        (prize.ids.length > 1 ? 'share_' : 'say_') +
            prize.kind +
            (prize.value === 1 ? '_one' : ''),
        {
            names,
            value: prize.value,
            total: prize.total,
        },
    );
});
</script>
<template>
    <aside
        v-if="award && line"
        class="memory-stage"
        role="status"
        data-testid="memory-stage"
    >
        <PlummoAvatar
            color="violet"
            :accessories="[]"
            class="host"
            :label="t('title')"
        />
        <div>
            <strong>{{ t(award.kind) }}</strong>
            <p>{{ line }}</p>
        </div>
    </aside>
</template>
<style scoped>
.memory-stage {
    pointer-events: none;
    position: fixed;
    z-index: 34;
    bottom: 13vh;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: 76vw;
    padding: 1.15rem 2rem;
    display: flex;
    gap: 1.2rem;
    align-items: center;
    border-radius: 1.8rem;
    color: #fff;
    background: #392263;
    border: 3px solid #ffdc7f;
    box-shadow: 0 10px 24px #25124b30;
    font-weight: 800;
    font-size: clamp(1rem, 1.6vw, 2rem);
    line-height: 1.25;
    text-align: left;
    overflow-wrap: anywhere;
}
.host {
    width: clamp(3rem, 6vw, 6rem);
    flex: none;
}
.memory-stage strong {
    color: #ffdc7f;
    font-size: 1.2em;
}
</style>
