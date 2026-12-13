<script setup lang="ts">
import { computed } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import type { MiniGameState, RoomState } from '@/types/rooms';

const props = defineProps<{
    game: MiniGameState;
    room: RoomState;
    phone?: boolean;
}>();
const { t } = useTranslations('rooms');
const seats = computed(() => {
    const { participants, teams = [], responses, awards } = props.game.round;
    return (teams.length ? teams.flat() : participants).flatMap((id) => {
        const player = props.room.players.find((p) => p.id === id);
        return player
            ? [
                  {
                      player,
                      number: participants.indexOf(id) + 1,
                      team: teams.findIndex((ids) => ids.includes(id)) + 1,
                      text: responses?.[id],
                      points: awards[id] ?? 0,
                  },
              ]
            : [];
    });
});
const team = computed(
    () =>
        seats.value.find((seat) => seat.number === props.game.me?.authorNumber)
            ?.team,
);
const partners = computed(() =>
    seats.value
        .filter(
            (seat) =>
                seat.team === team.value &&
                seat.number !== props.game.me?.authorNumber,
        )
        .map((seat) => seat.number + ' · ' + seat.player.name)
        .join(' + '),
);
</script>
<template>
    <div class="connection-rule">
        <strong>{{ t('connection_' + game.round.variant) }}</strong>
        <span v-if="game.phase !== 'reveal'">{{
            t('connection_goal_' + game.round.variant)
        }}</span>
        <b v-if="phone && team"
            >{{ t('connection_team', { number: team }) }} · {{ partners }}</b
        >
    </div>
    <div v-if="!phone" class="connection-grid" data-testid="connection-grid">
        <div
            v-for="(seat, index) in seats"
            :key="seat.player.id"
            class="connection-seat"
            :class="{ 'is-match': seat.points > 0 }"
            :style="{ '--delay': index * 120 + 'ms' }"
        >
            <PlummoAvatar
                :label="seat.player.name"
                :color="seat.player.color"
                :accessories="seat.player.accessories"
            />
            <div class="connection-caption">
                <small v-if="seat.team">{{
                    t('connection_team', { number: seat.team })
                }}</small>
                <strong>{{ seat.number }} · {{ seat.player.name }}</strong>
            </div>
            <template v-if="game.phase === 'reveal'">
                <span class="connection-answer">{{
                    seat.text || t('connection_pass')
                }}</span>
                <b v-if="seat.points" class="connection-score"
                    >+{{ seat.points }}</b
                >
            </template>
        </div>
    </div>
</template>
<style scoped>
.connection-rule {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: 4px 12px;
    text-align: center;
    font-size: clamp(14px, 1.65vw, 26px);
    line-height: 1.15;
    overflow-wrap: anywhere;
}
.connection-rule strong {
    color: var(--primary);
}
.connection-rule b {
    width: 100%;
}
.connection-grid {
    flex: 1;
    min-height: 0;
    container-type: size;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: minmax(0, 1fr);
    gap: clamp(4px, 1vh, 12px);
}
.connection-seat {
    border: 2px solid color-mix(in srgb, currentColor 20%, transparent);
    background: var(--card);
    border-radius: 1em;
    padding: 0 1.2cqw;
    display: flex;
    align-items: center;
    gap: 1cqw;
    font-size: min(2.2cqw, 6cqh);
    line-height: 1.05;
}
.connection-seat svg {
    width: min(6cqw, 18cqh);
}
.connection-caption {
    display: grid;
    min-width: 0;
    flex: 1;
}
.connection-caption strong {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.connection-seat.is-match {
    border-color: var(--mint);
    background: color-mix(in srgb, var(--mint) 16%, var(--card));
}
.connection-answer {
    flex: 1.35;
    overflow-wrap: anywhere;
    font-weight: 800;
    font-size: min(1.7cqw, 5cqh);
}
.connection-score {
    color: var(--primary);
}
@media (prefers-reduced-motion: no-preference) {
    .connection-answer,
    .connection-score {
        animation: answer-in 220ms var(--delay) backwards;
    }
    @keyframes answer-in {
        from {
            opacity: 0;
            transform: translateY(8px);
        }
    }
}
</style>
