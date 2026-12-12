<script setup lang="ts">
import { computed, inject } from 'vue';
import { Sparkles, Trophy } from '@lucide/vue';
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
const { t } = useTranslations('extras');
const name = (id?: number) => props.players.find((p) => p.id === id)?.name;
const choices = computed(() =>
    props.players.filter((p) => Object.hasOwn(props.party.scores, p.id)),
);
const oracles = computed(() =>
    choices.value
        .filter((p) => props.party.oracle?.[p.id])
        .sort(
            (a, b) =>
                (props.party.oracle?.[b.id] ?? 0) -
                (props.party.oracle?.[a.id] ?? 0),
        ),
);
const duellists = computed(() =>
    choices.value
        .filter((p) => props.party.duelStars?.[p.id])
        .map((p) => p.name + ' ×' + props.party.duelStars?.[p.id])
        .join(' · '),
);
const leaders = computed(() => {
    const best = Math.max(0, ...Object.values(props.party.stars ?? {}));
    return best >= 2
        ? choices.value
              .filter((p) => props.party.stars?.[p.id] === best)
              .map((p) => p.name)
              .join(' · ')
        : '';
});
</script>
<template>
    <div
        v-if="
            party.event ||
            party.outcome ||
            (party.phase === 'awards' &&
                (leaders || oracles.length || duellists))
        "
        class="extras"
        data-testid="party-extras"
    >
        <p v-if="party.outcome">
            <b>{{ t('result') }}</b>
            {{
                party.outcome.map(name).filter(Boolean).join(' · ') || t('none')
            }}
        </p>
        <template v-if="party.event === 'oracle'">
            <strong><Sparkles />{{ t('oracle') }}</strong>
            <p>{{ t('question') }}</p>
            <template v-if="me && choices.some((p) => p.id === me?.id)">
                <p v-if="party.pick" data-testid="pick-saved">
                    {{ t('saved', { name: name(party.pick) ?? t('gone') }) }}
                </p>
                <div v-else class="options">
                    <Button
                        v-for="player in choices"
                        :key="player.id"
                        :data-predict="player.id"
                        :disabled="busy"
                        variant="outline"
                        @click="post?.('extra_predict', { pick: player.id })"
                        >{{ player.name }}</Button
                    >
                </div>
            </template>
            <small>{{ t('hint') }}</small>
        </template>
        <template v-else-if="party.event">
            <strong><Sparkles />{{ t('surprise') }}</strong>
            <p>
                {{
                    t(party.event, {
                        name: name(party.spotlight) ?? t('someone'),
                    })
                }}
            </p>
        </template>
        <template v-if="party.phase === 'awards'">
            <p v-if="party.tandem">
                {{ t('tandem', { names: party.tandem.map(name).join(' + ') }) }}
            </p>
            <p v-else-if="leaders">
                {{
                    t('stars', {
                        names: leaders,
                        count: Math.max(...Object.values(party.stars ?? {})),
                    })
                }}
            </p>
            <p v-if="duellists">{{ t('duel.stars', { names: duellists }) }}</p>
            <template v-if="oracles.length">
                <strong><Trophy />{{ t('title') }}</strong>
                <ol>
                    <li v-for="player in oracles" :key="player.id">
                        {{ player.name }} · {{ party.oracle?.[player.id] }}
                    </li>
                </ol>
            </template>
        </template>
    </div>
</template>
<style scoped>
.extras {
    border-inline-start: 4px solid var(--primary);
    padding-inline-start: 0.85em;
    display: grid;
    gap: 0.45em;
    font-size: 1.07em;
    min-width: 0;
}
strong {
    display: flex;
    align-items: center;
    gap: 0.35em;
    color: var(--primary);
}
.options,
ol {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
}
.options button {
    min-height: 44px;
    max-width: 100%;
    white-space: normal;
    height: auto;
}
li {
    font-weight: bold;
    padding-inline-end: 0.65em;
}
@media (prefers-reduced-motion: no-preference) {
    strong svg {
        animation: arrival 0.45s ease-out;
    }
    @keyframes arrival {
        from {
            transform: rotate(-30deg) scale(0.5);
        }
    }
}
</style>
