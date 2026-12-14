<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { vFitText } from '@/lib/fitText';
import crown from '../../../public/plummo/accessories/crown.svg?inline';
import { Timer, Paintbrush, Gamepad2, LockKeyhole } from '@lucide/vue';
import BonusEffects from '@/components/BonusEffects.vue';
import { activeBonusEffects, bonusChoices, eatenQuestion } from '@/lib/bonuses';

import PlummoAvatar from '@/components/PlummoAvatar.vue';
import GameWinners from '@/components/GameWinners.vue';
import PhrasePlay from '@/components/PhrasePlay.vue';
import ChainGamePlay from '@/components/ChainGamePlay.vue';
import SocialGamePlay from '@/components/SocialGamePlay.vue';
import BluffGamePlay from '@/components/BluffGamePlay.vue';
import TribunalGamePlay from '@/components/TribunalGamePlay.vue';
import MiniGamePlay from '@/components/MiniGamePlay.vue';
import DrawingPlay from '@/components/DrawingPlay.vue';
import AnswerTexture from '@/components/AnswerTexture.vue';
import AudioClip from '@/components/AudioClip.vue';
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, RoomState, DrawingSender } from '@/types/rooms';
const props = defineProps<{
    game: GameState;
    room: RoomState;
    seconds: number;
    serverNow?: number;
    phone?: boolean;
    chief?: boolean;
    busy?: boolean;
    connected?: boolean;
    sendDrawing?: DrawingSender;
    sendPhrase?: DrawingSender;
    sendChain?: DrawingSender;
    sendMini?: DrawingSender;
    sendTribunal?: DrawingSender;
    sendBluff?: DrawingSender;
}>();
const emit = defineEmits<{
    answer: [choice: number];
    control: [action: string];
}>();
const playerContext = computed(() => ({
    room: props.room,
    phone: props.phone,
    busy: props.busy,
    connected: props.connected,
}));
const artistName = computed(() => {
    const { game, room } = props;
    if (game.type !== 'drawing') return '';
    return room.players.find((player) => player.id === game.round.artistId)
        ?.name;
});
const roundLabel = computed(() => {
    const { type } = props.game;
    if (!props.phone && type === 'tribunal' && props.game.phase === 'voting')
        return 'screen_votes';
    if (type === 'mini_games') return 'mini_round';
    if (type === 'blind_test') return 'blind_round';
    return type + '_round';
});
const { t } = useTranslations('rooms');
const effects = computed(() =>
    activeBonusEffects(
        props.game.bonuses?.effects ?? [],
        props.serverNow ?? Date.now() / 1000,
        props.game.phase,
    ),
);
const hasEffect = (kind: string) => effects.value.some((e) => e.kind === kind);
const question = computed(() =>
    'question' in props.game.round
        ? eatenQuestion(props.game.round.question, hasEffect('missing_word'))
        : '',
);
const revealedCurtains = ref(new Set<number>());
watch(
    () =>
        [
            props.game.id,
            props.game.round.number,
            effects.value.find((e) => e.kind === 'curtain')?.id,
        ].join(':'),
    () => {
        revealedCurtains.value = new Set();
    },
);
function concealed(index: number) {
    return (
        !!props.phone &&
        hasEffect('curtain') &&
        !revealedCurtains.value.has(index)
    );
}
function choose(index: number) {
    if (concealed(index)) {
        revealedCurtains.value.add(index);
        return;
    }
    emit('answer', index);
}
const timerValue = computed(() =>
    hasEffect('watch')
        ? '—'
        : (props.game.bonuses?.clock?.frozenValue ?? props.seconds),
);
const choices = computed(() =>
    'choices' in props.game.round
        ? bonusChoices(
              props.game.round.choices,
              effects.value,
              props.serverNow ?? Date.now() / 1000,
          ).map(({ choice, index }) => {
              const separator = choice.indexOf(' — ');
              const hidden = effects.value.some(
                  (effect) => effect.kind === 'artist',
              );
              const text =
                  hidden && separator >= 0
                      ? choice.slice(0, separator)
                      : choice;
              const split =
                  props.game.type === 'blind_test' && !hidden && separator >= 0
                      ? separator + 3
                      : 0;
              return {
                  index,
                  text,
                  artist: text.slice(0, split),
                  title: text.slice(split),
              };
          })
        : [],
);
const revealed = computed(
    () =>
        ['quiz', 'blind_test'].includes(props.game.type) &&
        'correct' in props.game.round &&
        props.game.round.correct !== null,
);
function responders(index: number) {
    if (!revealed.value || !('answers' in props.game.round)) return [];
    const answers = props.game.round.answers;
    return props.room.players.filter(
        (player) => answers?.[player.id] === index,
    );
}
const ranking = computed(() => {
    let rank = 0;
    let last: number | null = null;
    return props.room.ranking
        .filter((p) => p.id in props.game.scores)
        .map((p) => ({ ...p, score: props.game.scores[p.id] ?? 0 }))
        .sort((a, b) => b.score - a.score || a.id - b.id)
        .map((p, i) => {
            if (p.score !== last) rank = i + 1;
            last = p.score;
            return { ...p, rank };
        });
});
const leaders = computed(() => ranking.value.filter((p) => p.rank === 1));
const placed = computed(() => ranking.value.filter((p) => p.rank <= 3));
const tiedPlaces = computed(() =>
    placed.value.some((p, i) => p.rank === placed.value[i - 1]?.rank),
);
const host = computed(() =>
    props.room.players.find((p) => p.id === props.room.chiefId),
);
function stopGame() {
    if (window.confirm(t('confirm_stop'))) emit('control', 'stop');
}
function letter(index: number) {
    return String.fromCharCode(65 + index);
}
const quizStatus = computed(() => {
    const { type, me, round } = props.game;
    if (type !== 'quiz' && type !== 'blind_test') return '';
    if (round.correct === null)
        return me?.choice != null
            ? t('quiz_sent', { letter: letter(me.choice) })
            : '';
    const correct = letter(round.correct);
    if (!me?.eligible && !me?.answered) return t('quiz_solution', { correct });
    if (me.choice === null) return t('quiz_missed', { correct });
    if (me.choice === round.correct)
        return t('quiz_success', { correct, count: me.points ?? 0 });
    return t('quiz_wrong', { choice: letter(me.choice), correct });
});
</script>
<template>
    <section
        class="game-panel game-play"
        :class="{
            'tv-stage': !phone,
            'game-results-scene': game.phase === 'results',
            'has-ranking-list': phone && ranking.length > 3,
            'game-jelly': hasEffect('jelly'),
        }"
        :data-mode="game.type"
        data-testid="game-play"
    >
        <div
            v-if="
                game.phase === 'reveal' &&
                game.bonuses?.deltas &&
                Object.keys(game.bonuses.deltas).length
            "
            class="flex flex-wrap justify-center gap-2 text-sm font-bold"
            role="status"
        >
            <template v-for="player in room.players" :key="player.id">
                <span
                    v-if="game.bonuses.deltas[player.id]"
                    class="rounded-full bg-primary px-3 py-1 text-primary-foreground"
                    >{{ player.name }} · {{ t('bonus_delta') }}
                    {{ (game.bonuses.deltas[player.id] ?? 0) > 0 ? '+' : ''
                    }}{{ game.bonuses.deltas[player.id] }}</span
                >
            </template>
        </div>
        <BonusEffects
            v-if="phone || game.type !== 'drawing'"
            :dock="phone && game.phase !== 'results'"
            :effects="effects"
            :room="room"
            :now="serverNow"
        />
        <div
            class="game-phase-bar flex items-center justify-between gap-5 font-bold text-primary"
        >
            <p v-if="phone && game.phase === 'results'">
                {{ t('controller_ranking') }} · {{ t('controller_end') }}
            </p>
            <p
                v-else-if="
                    phone && game.type === 'drawing' && game.phase !== 'results'
                "
            >
                <Paintbrush /><template
                    v-if="game.me?.word && !game.round.word"
                    >{{ t('draw_word', { word: game.me.word }) }}</template
                ><template v-else
                    >{{ t('drawing_artist', { name: artistName ?? '' }) }}
                    <em>·</em> {{ game.round.tour }} /
                    {{ game.round.total }}</template
                >
            </p>
            <p v-else-if="phone && game.type === 'social' && game.me?.canVote">
                <LockKeyhole />{{ t('tap_vote') }}
            </p>
            <p
                v-else-if="
                    phone && game.type === 'bluff' && game.phase === 'voting'
                "
            >
                {{ t('tap_vote') }}
            </p>
            <p
                v-else-if="
                    phone && game.type === 'quiz' && game.phase !== 'results'
                "
            >
                <span v-if="quizStatus" role="status">{{ quizStatus }}</span
                ><template v-else
                    ><Gamepad2 />{{ t('quiz_name') }} <em>·</em>
                    {{ game.round.number }} / {{ game.round.total }}</template
                >
            </p>
            <p
                v-else-if="
                    !phone &&
                    game.phase === 'reveal' &&
                    revealed &&
                    'correct' in game.round &&
                    game.round.correct !== null
                "
                class="solution-label"
                role="status"
            >
                ✓
                {{
                    t('quiz_solution', { correct: letter(game.round.correct) })
                }}
            </p>
            <p v-else-if="game.type === 'chain' && game.phase === 'reveal'">
                {{ t('chain_name') }}
            </p>
            <p v-else>
                {{
                    t(roundLabel, {
                        number:
                            game.type === 'drawing'
                                ? game.round.tour
                                : game.round.number,
                        total: game.round.total,
                    })
                }}
            </p>
            <Teleport
                defer
                to=".phone-bonus-footer"
                :disabled="!phone || game.phase === 'results'"
            >
                <p
                    v-if="
                        [
                            'preparing',
                            'speaking_first',
                            'speaking_second',
                            'observing',
                            'answer',
                            'selecting',
                            'drawing',
                            'writing',
                            'presenting',
                            'voting',
                        ].includes(game.phase) &&
                        (phone || game.type !== 'tribunal')
                    "
                    class="game-timer tabular-nums"
                    role="timer"
                    :class="{ urgent: phone && Number(timerValue) <= 5 }"
                >
                    <Timer v-if="phone" aria-hidden="true" :size="17" />{{
                        timerValue
                    }}<template v-if="phone"> s</template>
                </p>
            </Teleport>
        </div>
        <AudioClip
            v-if="!phone && game.type === 'blind_test' && game.round.audio"
            :src="game.round.audio"
            :effects="effects"
            :now="serverNow"
            :revealing="game.phase === 'reveal'"
            :playing="
                ['answer', 'reveal'].includes(game.phase) && connected !== false
            "
        />
        <ChainGamePlay
            v-if="game.type === 'chain' && game.phase !== 'results'"
            v-show="game.phase !== 'paused' && game.phase !== 'resuming'"
            :game="game"
            v-bind="playerContext"
            :send="sendChain"
        />
        <PhrasePlay
            v-if="
                game.type === 'phrase' &&
                !['results', 'paused', 'resuming'].includes(game.phase)
            "
            :game="game"
            v-bind="playerContext"
            :send="sendPhrase"
        />
        <MiniGamePlay
            v-show="game.phase !== 'paused' && game.phase !== 'resuming'"
            v-if="
                game.phase !== 'results' &&
                (game.type === 'mini_games' ||
                    game.type === 'confession' ||
                    game.type === 'connection')
            "
            :key="game.me?.authorNumber ?? undefined"
            :game="game"
            v-bind="playerContext"
            :server-now="serverNow"
            :send="sendMini"
            @answer="emit('answer', $event)"
        />
        <h1
            v-if="game.phase === 'paused'"
            class="my-auto text-center text-3xl font-black"
        >
            <span>{{ t('game_paused') }}</span>
            <small v-if="!phone && host" class="block mt-4 text-xl">{{
                t('screen_pause', { name: host.name })
            }}</small>
        </h1>
        <div
            v-else-if="game.phase === 'resuming'"
            class="resume-scene"
            role="status"
        >
            <h1>{{ t('game_resuming') }}</h1>
            <strong :key="seconds" class="resume-count" role="timer">{{
                seconds
            }}</strong>
        </div>
        <template v-else-if="game.phase === 'results'">
            <h1 v-if="game.type === 'chain'" class="my-auto text-2xl">
                {{ t('chain_finished') }}
            </h1>
            <div
                v-else-if="phone"
                class="controller-story final-ranking"
                :class="{ dense: ranking.length > 4 }"
            >
                <div v-if="ranking[0]" class="winner-hero">
                    <PlummoAvatar
                        class="story-hero"
                        :accessories="ranking[0].accessories"
                        :color="ranking[0].color"
                    />
                    <img
                        v-if="!ranking[0].accessories.includes('crown')"
                        :src="crown"
                        alt=""
                    />
                </div>
                <h1 class="truncate">
                    {{
                        ranking[1]?.rank === 1 || !ranking[0]
                            ? t('game_results')
                            : t('game_winners', { names: ranking[0].name })
                    }}
                </h1>
                <p v-if="game.me?.points">
                    {{ t('last_gain', { count: game.me.points }) }}
                </p>
                <p v-if="game.targetReached">{{ t('session_results') }}</p>
                <ol class="lobby-players">
                    <li v-for="player in ranking" :key="player.id">
                        <b>{{ player.rank }}</b
                        ><PlummoAvatar
                            still
                            :color="player.color"
                            :accessories="player.accessories"
                        /><span class="truncate">{{ player.name }}</span
                        ><strong
                            >{{ player.score }} {{ t('short_points') }}</strong
                        >
                    </li>
                </ol>
            </div>
            <template v-else>
                <h1 class="text-2xl">{{ t('game_results') }}</h1>
                <p
                    v-if="leaders.length === 1"
                    class="results-congratulations text-summary"
                >
                    {{
                        t('game_winners', {
                            names: leaders[0].name,
                        })
                    }}
                </p>
                <p v-else-if="leaders.length" class="results-congratulations">
                    {{
                        t('screen_tie', {
                            count: leaders.length,
                            score: leaders[0].score,
                        })
                    }}
                </p>
                <div v-if="tiedPlaces" class="shared-ranking" role="status">
                    <div
                        v-for="player in placed"
                        :key="player.id"
                        :data-rank="player.rank"
                        data-testid="winner-avatar"
                    >
                        <PlummoAvatar
                            :label="player.name"
                            :color="player.color"
                            :accessories="player.accessories"
                            mood="win"
                        />
                        <strong
                            >{{ player.rank }} ·
                            <span class="ranked-name">{{
                                player.name
                            }}</span></strong
                        ><span>{{ player.score }} {{ t('score') }}</span>
                    </div>
                </div>
                <GameWinners
                    v-else
                    :personalities="room.memories?.personalities"
                    :winners="placed"
                    :motion-key="`${game.id}:results`"
                />
                <p v-if="game.targetReached" class="text-sm">
                    {{ t('session_results') }}
                </p>
            </template>
            <Button
                v-if="chief && phone"
                :disabled="busy"
                @click="emit('control', 'lobby')"
                >{{ t('back_lobby') }}</Button
            >
        </template>
        <DrawingPlay
            v-else-if="game.type === 'drawing'"
            :game="game"
            v-bind="playerContext"
            :server-now="serverNow"
            :seconds="timerValue"
            :send="sendDrawing"
        />
        <SocialGamePlay
            v-else-if="
                game.type === 'social' ||
                game.type === 'affinity' ||
                game.type === 'impostor'
            "
            :effects="effects"
            :concealed="concealed"
            :game="game"
            v-bind="playerContext"
            :server-now="serverNow"
            @answer="choose"
        />
        <BluffGamePlay
            v-else-if="game.type === 'bluff'"
            :game="game"
            v-bind="playerContext"
            :server-now="serverNow"
            :send="sendBluff"
        />
        <TribunalGamePlay
            v-else-if="game.type === 'tribunal'"
            :game="game"
            v-bind="playerContext"
            :server-now="serverNow"
            :send="sendTribunal"
            :seconds="timerValue"
        />
        <template
            v-else-if="game.type === 'quiz' || game.type === 'blind_test'"
        >
            <div v-if="!phone" class="game-question">
                <h1
                    v-fit-text="question"
                    class="text-summary text-xl lg:text-3xl"
                >
                    {{ question }}
                </h1>
            </div>
            <p v-if="phone && !game.me?.eligible && !revealed" class="text-sm">
                {{ t('next_round_wait') }}
            </p>
            <TransitionGroup
                tag="div"
                class="game-choices"
                :class="{ 'controller-answers': phone }"
                name="answer"
            >
                <div
                    v-for="{ index, text, artist, title } in choices"
                    :key="index"
                    v-button-shape
                    class="game-choice"
                    :data-answer="index"
                    :style="
                        game.bonuses?.eliminated?.includes(index)
                            ? { opacity: 0.22 }
                            : undefined
                    "
                    :data-color="index % 8"
                    :class="{
                        correct: revealed && game.round.correct === index,
                        wrong:
                            phone &&
                            revealed &&
                            game.me?.choice === index &&
                            game.round.correct !== index,
                        muted:
                            revealed &&
                            game.round.correct !== index &&
                            (!phone || game.me?.choice !== index),
                        chosen: game.me?.choice === index,
                    }"
                >
                    <button
                        v-if="phone"
                        class="choice-face"
                        :aria-pressed="game.me?.choice === index"
                        type="button"
                        :disabled="
                            busy ||
                            game.bonuses?.eliminated?.includes(index) ||
                            game.phase !== 'answer' ||
                            !game.me?.eligible ||
                            game.me.answered
                        "
                        @click="choose(index)"
                    >
                        <span
                            v-if="concealed(index)"
                            class="answer-curtain"
                            :aria-label="t('bonus_reveal')"
                            ><span>✦</span
                            ><small>{{ t('bonus_reveal') }}</small></span
                        >
                        <AnswerTexture :variant="index % 8" />
                        <span
                            v-if="revealed && game.round.correct === index"
                            class="answer-mark"
                            aria-hidden="true"
                            >✓</span
                        >
                        <span
                            v-else-if="revealed && game.me?.choice === index"
                            class="answer-mark"
                            aria-hidden="true"
                            >×</span
                        >
                        <span
                            class="choice-letter"
                            :class="{
                                'answer-upside': hasEffect('alphabet'),
                            }"
                            >{{ letter(index) }}</span
                        >
                    </button>
                    <p
                        v-else
                        class="choice-face font-bold"
                        :data-short="text.length <= 24 || undefined"
                    >
                        <AnswerTexture :variant="index % 8" />
                        <span
                            class="choice-letter"
                            :class="{
                                'answer-upside': hasEffect('alphabet'),
                            }"
                            >{{ letter(index) }}</span
                        ><span
                            v-fit-text="text"
                            class="text-summary"
                            :class="{ 'answer-upside': hasEffect('alphabet') }"
                            ><span
                                v-if="artist"
                                class="answer-artist font-medium"
                                >{{ artist }}</span
                            >{{ title }}</span
                        >
                    </p>
                    <div
                        v-if="!phone && revealed && responders(index).length"
                        class="choice-plummos"
                    >
                        <PlummoAvatar
                            v-for="(player, position) in responders(index)"
                            :key="player.id"
                            :style="
                                !phone
                                    ? {
                                          animationDelay:
                                              140 +
                                              Math.min(position, 8) * 60 +
                                              'ms',
                                      }
                                    : undefined
                            "
                            :color="player.color"
                            :accessories="player.accessories"
                            :label="player.name"
                        />
                    </div>
                </div>
            </TransitionGroup>
            <p
                v-if="phone && game.type === 'blind_test'"
                class="quiz-feedback"
                role="status"
            >
                {{ quizStatus }}
            </p>
        </template>
        <div
            v-if="chief && phone && game.phase === 'paused'"
            class="flex flex-wrap gap-2"
        >
            <Button
                :disabled="busy || game.exhausted"
                @click="emit('control', 'resume')"
                >{{ t('resume_game') }}</Button
            >
            <Button variant="outline" :disabled="busy" @click="stopGame">{{
                t('stop_game')
            }}</Button>
        </div>
    </section>
</template>

<style scoped>
.controller-active .game-question h1.text-summary {
    font-size: clamp(16px, 4.5vw, 21px);
    line-height: 1.17;
    -webkit-line-clamp: 5;
}
.controller-answers .game-choice {
    container-type: size;
}
.controller-answers .game-choice .choice-face > .text-summary {
    display: block;
    font-size: clamp(14px, min(12cqw, 18cqh), 21px);
    line-height: 1.12;
    overflow-wrap: anywhere;
}
.controller-answers .game-choice .choice-letter {
    flex: none;
    width: clamp(22px, 30cqh, 40px);
    height: clamp(22px, 30cqh, 40px);
    font-size: clamp(14px, 20cqh, 24px);
}
.controller-answers .game-choice.chosen .choice-letter {
    background: var(--ink);
    color: var(--paper);
}
.answer-mark {
    position: absolute;
    top: 4px;
    right: 7px;
    font-size: 21px;
    line-height: 1;
}
.quiz-feedback {
    min-height: 1.15em;
    text-align: center;
    font-size: 15px;
    font-weight: 900;
    color: var(--primary);
    line-height: 1.15;
}
@container (height < 92px) {
    .controller-answers .game-choice > .choice-face {
        flex-direction: row;
        padding: 4px;
    }
    .controller-answers .game-choice .choice-face > .text-summary {
        font-size: 13px;
    }
    .answer-mark {
        font-size: 14px;
        right: 3px;
        top: 2px;
    }
}
@media (max-height: 520px) {
    .controller-active .game-question h1.text-summary {
        -webkit-line-clamp: 3;
    }
}

@media (prefers-reduced-motion: no-preference) {
    .tv-stage .choice-plummos > *,
    .tv-stage .results-congratulations {
        animation: studio-reveal 0.32s ease-out backwards;
    }
    .tv-stage .results-congratulations {
        animation-delay: 0.64s;
    }
}
@keyframes studio-reveal {
    from {
        opacity: 0;
        transform: translateY(0.45em) scale(0.8);
    }
}
</style>
