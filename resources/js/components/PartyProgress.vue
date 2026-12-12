<script setup lang="ts">
import { computed, watch, ref } from 'vue';
import { useTranslations } from '@/composables/useTranslations';
import type { PartyState, Player } from '@/types/rooms';
import { partyStandings } from '@/lib/party';
const props = defineProps<{
    party: PartyState;
    players: Player[];
    me?: Player;
}>();
const { t } = useTranslations('party');
const race = computed(
    () =>
        props.party.finale &&
        props.party.step === props.party.program.length - 1,
);
const leaders = computed(() =>
    partyStandings(props.players, props.party.race).filter((p) => p.rank === 1),
);

// A fresh screen gets the current state without replaying old announcements.
const revealedBy = ref<number>();
watch(
    () => props.party.reveals,
    (next, previous) => {
        if (props.me) return;
        const latest = next.at(-1);
        if (!latest || previous.some((row) => row.player === latest.player))
            return;
        revealedBy.value = latest.player;
    },
);
watch(revealedBy, (id, _, cleanup) => {
    if (id === undefined) return;
    const timer = setTimeout(() => {
        revealedBy.value = undefined;
    }, 5500);
    cleanup(() => clearTimeout(timer));
});
const reveal = computed(() =>
    props.party.reveals.find((r) => r.player === revealedBy.value),
);
const name = computed(
    () => props.players.find((p) => p.id === revealedBy.value)?.name,
);
</script>
<template>
    <div class="progress-label" aria-live="polite">
        <template v-if="reveal && name"
            >{{ name }} · {{ reveal.text }}
        </template>
        <template v-else-if="party.mode === 'coop'">
            {{ t('team_progress', { won: party.wins, total: party.attempts }) }}
            <span v-if="!me" class="team-meter" aria-hidden="true">
                <i
                    :style="{
                        width:
                            (party.attempts
                                ? (party.wins * 100) / party.attempts
                                : 0) + '%',
                    }"
                />
            </span>
        </template>
        <template v-else-if="race && me">{{
            t('steps', { count: party.race[me.id] ?? 0 })
        }}</template>
        <template v-else-if="race && leaders.length">{{
            t('leading', {
                name: leaders.map((p) => p.name).join(' · '),
                count: leaders[0].value,
            })
        }}</template>
        <template v-else>{{
            t('step', { step: party.step + 1, total: party.program.length })
        }}</template>
    </div>
</template>
<style scoped>
.progress-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    font:
        600 clamp(13px, 1.3vw, 24px) Fredoka,
        sans-serif;
    color: var(--primary);
}

.team-meter {
    display: block;
    position: relative;
    height: 0.4em;
    border-radius: 1em;
    background: var(--card);
}
.team-meter i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--mint);
}
.team-meter::after {
    position: absolute;
    content: '';
    top: -25%;
    height: 150%;
    left: 60%;
    width: 3px;
    background: var(--primary);
}
</style>
