<script setup lang="ts">
import { UsersRound, Brain, Sparkles, Handshake } from '@lucide/vue';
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
    const {
        participants,
        teams = [],
        links = [],
        responses,
        awards,
    } = props.game.round;
    const order = teams.length
        ? teams.flat()
        : [...new Set([...links.flat(), ...participants])];
    return order.flatMap((id) => {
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
        .map((seat) => seat.player.name)
        .join(t('connection_and')),
);
const result = computed(() => {
    const { round, me } = props.game;
    if (!me?.authorNumber) return t('next_round_wait');
    if (!me.submitted) return t('connection_timeout');
    if (!me.draft) return t('connection_passed');
    const names = seats.value
        .filter((seat) => round.matches?.includes(seat.player.id))
        .map((seat) => seat.player.name)
        .join(', ');
    if (round.variant === 'original') {
        if (names) return t('connection_duplicate', { names });
        return t(me.points ? 'connection_unique' : 'connection_not_enough');
    }
    if (round.variant === 'unanimous')
        return t(me.points ? 'connection_all' : 'connection_not_all');
    return names
        ? t('connection_same', { names })
        : t(
              round.variant === 'duo'
                  ? 'connection_no_pair'
                  : 'connection_no_match',
          );
});
</script>
<template>
    <div class="connection-rule">
        <strong
            ><component
                :is="
                    {
                        duo: UsersRound,
                        telepathy: Brain,
                        original: Sparkles,
                        unanimous: Handshake,
                    }[game.round.variant]
                "
                v-if="!phone && game.round.variant"
                aria-hidden="true"
                class="inline-block mr-2"
            />{{ t('connection_' + game.round.variant) }}</strong
        >
        <span v-if="game.phase !== 'reveal'">{{
            t('connection_goal_' + game.round.variant)
        }}</span>
        <b v-if="phone && team && game.phase !== 'reveal'">{{
            t('connection_with', { names: partners })
        }}</b>
    </div>
    <div
        v-if="phone && game.phase === 'reveal'"
        class="connection-feedback"
        role="status"
    >
        <strong v-if="game.me?.draft">{{ game.me.draft }}</strong>
        <span>{{ result }}</span>
        <b v-if="game.me?.authorNumber"
            >+{{ game.me.points ?? 0 }} {{ t('score') }}</b
        >
    </div>
    <div
        v-if="!phone"
        class="connection-grid"
        :class="{
            'small-group': seats.length <= 4,
            'one-row': seats.length <= 2,
        }"
        data-testid="connection-grid"
    >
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
                <strong>{{ seat.player.name }}</strong>
            </div>
            <template v-if="game.phase === 'reveal'">
                <span
                    class="connection-answer"
                    :class="{ 'long-answer': (seat.text?.length ?? 0) > 16 }"
                    >{{ seat.text || t('connection_pass') }}</span
                >
                <b v-if="seat.points" class="connection-score"
                    >+{{ seat.points }}</b
                >
            </template>
        </div>
    </div>
</template>
<style scoped>
.connection-feedback {
    margin: auto;
    width: min(96%, 26rem);
    padding: clamp(12px, 3vh, 26px) 14px;
    background: var(--card);
    border: 2px solid var(--primary);
    border-radius: 22px;
    box-shadow: 0 5px 0 var(--edge);
    display: grid;
    gap: 8px;
    text-align: center;
    font-weight: 700;
    line-height: 1.15;
    overflow-wrap: anywhere;
}
.connection-feedback strong,
.connection-feedback b {
    color: var(--primary);
    font-size: clamp(20px, 6vw, 28px);
}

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
    background:
        radial-gradient(ellipse at left, #ffffff12, transparent 70%),
        var(--card);
    box-shadow: 0 4px 0 var(--edge);
    border-radius: min(1em, 4cqh);
    padding: 0 1.2cqw;
    display: flex;
    align-items: center;
    gap: 1cqw;
    font-size: min(2.2cqw, 6cqh);
    line-height: 1.05;
}
.connection-seat svg {
    width: min(7cqw, 17cqh);
    flex: none;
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
    flex: 1.6;
    min-width: 0;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
    font-weight: 800;
    font-size: min(2.1cqw, 5cqh);
}
.connection-score {
    color: var(--ink);
    background: var(--mint);
    border-radius: 1em;
    padding: 0.15em 0.35em;
    font-variant-numeric: tabular-nums;
}
.connection-caption small {
    font-size: 0.72em;
    font-weight: 700;
}
.small-group {
    gap: min(2vh, 1.5vw);
    max-height: 40vw;
    margin-block: auto;
}
.small-group .connection-seat {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-content: center;
    column-gap: 1.5cqw;
    row-gap: 1cqh;
    padding-inline: 2cqw;
    font-size: min(2.7cqw, 7cqh);
}
.small-group .connection-seat svg {
    grid-row: 1 / 3;
    width: min(10cqw, 29cqh);
}
.small-group
    .connection-seat:not(:has(.connection-answer))
    .connection-caption {
    grid-row: 1 / 3;
}
.small-group .connection-answer {
    grid-column: 2 / -1;
    text-align: left;
    font-size: min(2.5cqw, 6cqh);
}
.small-group .connection-score {
    grid-column: 3;
    grid-row: 1;
}
.one-row {
    max-height: 21vw;
}
.one-row .connection-seat {
    font-size: min(3.2cqw, 14cqh);
}
.one-row .connection-seat svg {
    width: min(12cqw, 62cqh);
}
.one-row .connection-answer {
    font-size: min(3cqw, 12cqh);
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
