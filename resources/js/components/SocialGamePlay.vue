<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { Eye, EyeOff, Search, Heart, UsersRound } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { computed, ref, watch } from 'vue';

import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import { bonusChoices } from '@/lib/bonuses';
import type { BonusEffect, RoomState, SocialGameState } from '@/types/rooms';
const props = defineProps<{
    game: SocialGameState;
    room: RoomState;
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    effects: BonusEffect[];
    concealed: (index: number) => boolean;
    serverNow?: number;
}>();
const emit = defineEmits<{ answer: [choice: number] }>();
const { t } = useTranslations('rooms');
const round = computed(() => props.game.round);
const visibleWord = ref(false);
watch(
    () =>
        [
            props.game.id,
            round.value.number,
            props.game.phase,
            props.game.me?.word,
        ].join(':'),
    () => (visibleWord.value = false),
);
const reveal = computed(() => props.game.phase === 'reveal');
const interactive = computed(() => props.phone && props.game.me?.canVote);
const player = (id: number | null) =>
    props.room.players.find((p) => p.id === id);
const subject = computed(() =>
    props.game.type === 'affinity' && !props.phone
        ? player(round.value.subject)
        : undefined,
);
function identity(id: number | null) {
    const person = player(id);
    return person
        ? round.value.candidates.indexOf(id) + 1 + ' · ' + person.name
        : '';
}
const headline = computed(() => {
    const { type, phase } = props.game;
    if (type === 'social') return round.value.question;
    if (type === 'affinity') {
        const name = subject.value?.name ?? identity(round.value.subject);
        if (
            !props.phone &&
            reveal.value &&
            round.value.solution !== null &&
            round.value.choices[round.value.solution]
        )
            return t('screen_choice', {
                name,
                choice: round.value.choices[round.value.solution],
            });
        if (reveal.value) return t('affinity_reveal', { name });
        if (phase === 'selecting')
            return interactive.value
                ? t('affinity_pick')
                : t('affinity_selecting', { name });
        return t(props.phone ? 'affinity_guess' : 'screen_guess', { name });
    }
    if (reveal.value)
        return t('impostor_reveal', {
            name: identity(round.value.impostor),
            word: round.value.words[0]!,
            other: round.value.words[1]!,
        });
    return t(phase === 'preparing' ? 'impostor_clues' : 'impostor_vote');
});
const options = computed(() => {
    const r = round.value;
    const affinity = props.game.type === 'affinity';
    const labels = affinity ? r.choices : r.candidates.map(identity);
    return bonusChoices(
        labels,
        props.effects,
        props.serverNow ?? Date.now() / 1000,
    )
        .filter((o) => o.choice)
        .map(({ index, choice }) => {
            const id = affinity ? null : (r.candidates[index] ?? null);
            return {
                index,
                choice,
                person: player(id),
                count: id === null ? null : (r.totals[id] ?? 0),
                winner:
                    id === null ? r.solution === index : r.winners.includes(id),
                spy: id !== null && r.impostor === id,
            };
        });
});
</script>
<template>
    <section
        class="social-stage"
        :data-mode="game.type"
        :class="{ compact: phone }"
        :data-testid="game.type + '-play'"
    >
        <h1 v-if="game.phase === 'waiting'">{{ t('social_wait') }}</h1>
        <h1 v-else-if="round.canceled">{{ t('social_skipped') }}</h1>
        <div
            v-else-if="
                phone &&
                game.type === 'impostor' &&
                game.phase === 'preparing' &&
                game.me?.word
            "
            class="controller-story"
        >
            <PlummoAvatar :accessories="['round-glasses']" class="story-hero" />
            <h1>{{ visibleWord ? game.me.word : t('impostor_word') }}</h1>
            <p>{{ t(visibleWord ? 'secret_hide_hint' : 'secret_private') }}</p>
            <Button
                :aria-pressed="visibleWord"
                @click="visibleWord = !visibleWord"
                ><EyeOff v-if="visibleWord" /><Eye v-else />{{
                    t(visibleWord ? 'secret_hide' : 'secret_open')
                }}</Button
            >
        </div>
        <template v-else>
            <h1 v-if="!phone || game.type !== 'social'">
                <component
                    :is="
                        game.type === 'affinity'
                            ? Heart
                            : game.type === 'impostor'
                              ? Search
                              : UsersRound
                    "
                    v-if="!phone"
                    class="mode-icon"
                    aria-hidden="true"
                />
                {{
                    !phone && game.type === 'affinity'
                        ? round.question
                        : headline
                }}
            </h1>
            <p v-if="!phone && game.type === 'affinity'">
                {{ headline }}
            </p>
            <p v-if="phone && game.me?.word && game.type !== 'impostor'">
                {{ t('impostor_word') }} ·
                <strong class="text-primary">{{ game.me.word }}</strong>
            </p>
            <p v-if="phone && !game.me?.eligible && !reveal">
                {{ t('next_round_wait') }}
            </p>
            <p
                v-else-if="
                    !phone &&
                    game.type === 'social' &&
                    !reveal &&
                    !game.me?.answered
                "
            >
                {{ t('social_pick') }}
            </p>

            <div class="social-options">
                <button
                    v-for="o in options"
                    :key="o.index"
                    v-button-shape
                    :data-color="o.index"
                    type="button"
                    class="social-card"
                    :class="{
                        leader: reveal && o.winner,
                        spy: reveal && o.spy,
                    }"
                    :disabled="!interactive || busy || connected === false"
                    @click="emit('answer', o.index)"
                >
                    <span
                        v-if="concealed(o.index)"
                        :aria-label="
                            t('social_reveal', { number: o.index + 1 })
                        "
                        >✦ ✦ ✦</span
                    >
                    <template v-else>
                        <PlummoAvatar
                            v-if="o.person"
                            :label="o.person.name"
                            :personality="
                                room.memories?.personalities?.[o.person.id]
                            "
                            :mood="reveal && o.winner ? 'win' : 'neutral'"
                            :color="o.person.color"
                            :accessories="o.person.accessories"
                            :motion="reveal && o.winner ? 'podium' : 'idle'"
                            class="social-avatar"
                        />
                        <Search
                            v-if="reveal && o.spy"
                            aria-hidden="true"
                            class="shrink-0"
                        />
                        <span
                            v-if="game.type === 'affinity' && !phone"
                            class="candidate affinity-label"
                        >
                            <span class="affinity-letter">{{
                                String.fromCharCode(65 + o.index)
                            }}</span
                            ><span class="affinity-separator"> · </span
                            ><span
                                class="affinity-answer"
                                :class="{ 'long-choice': o.choice.length > 26 }"
                                >{{ o.choice }}</span
                            >
                        </span>
                        <span v-else class="candidate">{{
                            game.type === 'affinity'
                                ? String.fromCharCode(65 + o.index)
                                : phone && o.person
                                  ? o.person.name
                                  : o.choice
                        }}</span>
                        <strong
                            v-if="reveal && o.count !== null"
                            class="ml-auto rounded-full bg-primary px-2 text-primary-foreground"
                            >{{ o.count }}</strong
                        >
                    </template>
                </button>
                <div
                    v-if="subject"
                    class="affinity-portrait"
                    aria-hidden="true"
                >
                    <b class="subject-seat">{{
                        round.candidates.indexOf(subject.id) + 1
                    }}</b
                    ><PlummoAvatar
                        :color="subject.color"
                        :accessories="subject.accessories"
                        :mood="reveal ? 'win' : 'neutral'"
                    />
                </div>
            </div>
            <p v-if="reveal && game.type === 'social' && !round.winners.length">
                {{ t('social_neutral') }}
            </p>
            <p v-else-if="reveal && game.me?.points" role="status">
                {{ t('social_points', { points: game.me.points }) }}
            </p>
            <p v-else-if="game.me?.answered && !reveal" role="status">
                {{ t('social_done') }}
            </p>
        </template>
    </section>
</template>
<style scoped>
.affinity-portrait {
    display: none;
}

.social-stage {
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    gap: clamp(0.5rem, 1.5vh, 1.5rem);
    min-height: 0;
    overflow: auto;
    text-align: center;
    flex: 1;
    font-size: clamp(1rem, 2.4vh, 2rem);
    font-weight: 700;
    overflow-wrap: anywhere;
}
h1 {
    font-size: 1.45em;
    font-weight: 900;
    line-height: 1.12;
}
.social-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5em;
}
.social-card {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.45em;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: var(--button-radius);
    padding: 0.35em;
    min-height: 3em;
    font-weight: 800;
}
.social-card:enabled {
    cursor: pointer;
    box-shadow: 0 0.2em var(--border);
}
.social-card:enabled:active {
    transform: translateY(0.12em);
}
.social-avatar {
    width: clamp(2rem, 7vh, 5rem);
    flex-shrink: 0;
}
.leader {
    border-color: var(--primary);
    background: color-mix(in srgb, var(--primary) 16%, var(--card));
}
.spy {
    outline: 3px dashed var(--destructive);
    outline-offset: -4px;
}
.compact {
    font-size: 1rem;
}
.compact h1 {
    font-size: 1.15rem;
}
.compact .social-avatar {
    width: 1.7rem;
}
.compact .social-card {
    font-size: 0.875rem;
    gap: 0.2em;
    min-height: 3.3rem;
}

@media (max-height: 680px) {
    .compact {
        gap: 0.26rem;
        font-size: 0.86rem;
    }
    .compact h1 {
        font-size: 0.98rem;
        max-height: 3.4em;
        overflow: auto;
    }
    .compact .social-card {
        min-height: 2.6rem;
        line-height: 1.05;
        padding: 0.24em;
    }
    .compact .social-options {
        gap: 0.32rem;
    }
    .compact p {
        max-height: 3em;
        overflow: auto;
    }
}
@media (orientation: landscape) and (max-height: 520px) {
    .compact .social-options {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .compact .social-card {
        font-size: 0.8rem;
    }
    .compact .social-avatar {
        width: 1.35rem;
    }
    .compact h1 {
        max-height: 2.25em;
    }
    .compact p {
        max-height: 1.5em;
    }
}

.mode-icon {
    display: inline-block;
    width: 1em;
    height: 1em;
    color: var(--primary);
    vertical-align: -0.1em;
    margin-right: 0.2em;
}
.compact[data-mode='affinity'] .candidate {
    font-size: clamp(22px, 6vmin, 44px);
}
.social-stage:not(.compact) .candidate {
    font-size: 1.16em;
    line-height: 1.05;
}
.social-stage:not(.compact) .social-options {
    min-height: 0;
    grid-auto-rows: minmax(0, 1fr);
}
.social-stage:not(.compact) .social-card {
    min-height: 0;
}
.social-stage:not(.compact) .social-avatar {
    max-height: 100%;
    width: 8dvh;
}
</style>
