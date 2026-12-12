<script setup lang="ts">
import { computed, inject } from 'vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { postParty, partyStandings } from '@/lib/party';
import PersonalCard from '@/components/PersonalCard.vue';
import type {
    EncoreOption,
    PartyState,
    Player,
    RoomState,
} from '@/types/rooms';
const props = defineProps<{
    party: PartyState;
    poll: NonNullable<PartyState['poll']>;
    room: RoomState;
    me?: Player;
    busy?: boolean;
}>();
const post = inject(postParty, undefined);
const { t } = useTranslations('party');
const choices = computed(
    () => Object.keys(props.poll.totals) as EncoreOption[],
);
const rows = computed(() =>
    partyStandings(
        props.room.players,
        props.party.finale && props.party.mode === 'express'
            ? props.party.race
            : props.party.scores,
    ),
);
const mine = computed(() => rows.value.find((row) => row.id === props.me?.id));
</script>
<template>
    <section class="encore" data-testid="encore-poll">
        <strong>{{ t('poll.title') }}</strong>
        <div class="options" aria-live="polite">
            <template v-for="option in choices" :key="option">
                <Button
                    v-if="me"
                    :data-encore="option"
                    :variant="poll.choice === option ? 'default' : 'outline'"
                    :aria-pressed="poll.choice === option"
                    :disabled="busy"
                    @click="post?.('encore_vote', { option })"
                    >{{ t('poll.' + option) }}
                    <b>{{ poll.totals[option] }}</b></Button
                >
                <span v-else :data-total="option"
                    >{{ t('poll.' + option) }}
                    <b>{{ poll.totals[option] }}</b></span
                >
            </template>
        </div>
        <template v-if="me">
            <Button
                v-if="me.id === room.chiefId && poll.winner"
                data-testid="encore-confirm"
                :disabled="busy"
                @click="post?.('encore_confirm', { option: poll.winner })"
                >{{
                    t('poll.confirm', { choice: t('poll.' + poll.winner) })
                }}</Button
            >
            <small v-else>{{ t('poll.hint') }}</small>
            <PersonalCard
                v-if="room.memories?.personal && mine"
                :me="me"
                :result="room.memories.personal"
                :rank="mine.rank"
                :total="rows.length"
                :party="party"
            />
        </template>
    </section>
</template>
<style scoped>
.encore {
    display: grid;
    gap: 0.45em;
    min-width: 0;
}
.options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.35em;
}
.options > * {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3em;
    text-align: left;
}
.encore button {
    white-space: normal;
    height: auto;
    line-height: 1.16;
    min-height: 44px;
    --control-padding: 6px;
    font-size: 0.95em;
}
.options b {
    font-variant-numeric: tabular-nums;
    background: var(--mint);
    color: var(--ink);
    border-radius: 1em;
    padding: 0.1em 0.45em;
}
.options span {
    border-radius: 0.7em;
    background: var(--card);
    padding: 0.25em 0.6em;
    font-size: 0.9em;
}
</style>
