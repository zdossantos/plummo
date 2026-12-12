<script setup lang="ts">
import { computed, inject } from 'vue';
import { BadgeCheck } from '@lucide/vue';
import PartyMission from '@/components/PartyMission.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { postParty } from '@/lib/party';
import type { PartyState, Player } from '@/types/rooms';

const props = defineProps<{
    party: PartyState;
    players: Player[];
    me?: Player;
    busy?: boolean;
}>();
const post = inject(postParty, undefined);
const { t } = useTranslations('party');
const secret = computed(
    () =>
        props.me &&
        props.party.mission &&
        !props.party.reveals.some((r) => r.player === props.me?.id),
);
const current = computed(
    () =>
        props.party.reveals.find((r) => r.canVote) ??
        props.party.reveals.find((r) => !r.result) ??
        props.party.reveals.at(-1),
);
const author = computed(() =>
    props.players.find((p) => p.id === current.value?.player),
);
</script>
<template>
    <div
        v-if="secret || current"
        class="ceremony"
        data-testid="mission-ceremony"
    >
        <div v-if="secret && me" class="private-mission">
            <p>{{ t('vote.offer') }}</p>
            <PartyMission :party="party" :player-id="me.id" :busy="!!busy" />
        </div>
        <div
            v-if="current && author"
            :key="current.player"
            class="case"
            aria-live="polite"
        >
            <strong>{{ t('vote.case', { name: author.name }) }}</strong>
            <p>{{ current.text }}</p>
            <div v-if="current.result" class="verdict">
                <BadgeCheck v-if="current.result === 'won'" />
                {{ t('vote.' + current.result) }}
            </div>
            <div v-else-if="me && current.canVote" class="ballot">
                <Button
                    v-for="choice in ['yes', 'no', 'pass']"
                    :key="choice"
                    :variant="choice === 'yes' ? 'default' : 'outline'"
                    :disabled="busy"
                    :data-vote="choice"
                    @click="
                        post?.('mission_vote', {
                            owner: current.player,
                            verdict: choice,
                        })
                    "
                >
                    {{ t('vote.' + choice) }}
                </Button>
            </div>
            <p v-else>{{ t('vote.wait') }}</p>
        </div>
    </div>
</template>
<style scoped>
.ceremony,
.private-mission,
.case {
    display: grid;
    gap: 0.45em;
}
.case {
    padding: 0.6em 0.8em;
    border: 2px solid var(--ink);
    border-radius: 1em;
    background: var(--card);
    overflow-wrap: anywhere;
}
.case strong {
    color: var(--primary);
}
.ballot,
.verdict {
    display: flex;
    align-items: center;
    gap: 0.45em;
    flex-wrap: wrap;
}
.verdict {
    font-weight: 700;
}
.ballot button {
    flex: 1;
    --control-padding: 6px;
}
@media (prefers-reduced-motion: no-preference) {
    .case {
        animation: uncover 0.24s ease-out;
    }
}
@keyframes uncover {
    from {
        opacity: 0;
        transform: translateY(0.4em);
    }
}
</style>
