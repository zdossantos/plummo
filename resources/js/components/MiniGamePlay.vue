<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoundDraft } from './useRoundDraft';
import { Eye } from '@lucide/vue';
import GameSpotlight from '@/components/GameSpotlight.vue';
import ConnectionBoard from '@/components/ConnectionBoard.vue';
import MiniGameScene from '@/components/MiniGameScene.vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import AnswerTexture from '@/components/AnswerTexture.vue';
import RoundTextField from '@/components/RoundTextField.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { activeBonusEffects, bonusChoices } from '@/lib/bonuses';
import type { DrawingSender, MiniGameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    game: MiniGameState;
    room: RoomState;
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    serverNow?: number;
    send?: DrawingSender;
}>();
const emit = defineEmits<{ answer: [choice: number] }>();
const { t } = useTranslations('rooms');
const now = computed(() => props.serverNow ?? Date.now() / 1000);
const revealed = computed(() => props.game.phase === 'reveal');
const effects = computed(() =>
    activeBonusEffects(
        props.game.bonuses?.effects ?? [],
        now.value,
        props.game.phase,
    ),
);
const hasEffect = (kind: string) => effects.value.some((e) => e.kind === kind);
const choices = computed(() =>
    bonusChoices(props.game.round.choices, effects.value, now.value),
);
const curtain = ref(new Set<number>());
watch(
    () =>
        [
            props.game.id,
            props.game.round.number,
            effects.value.find((e) => e.kind === 'curtain')?.id,
        ].join(':'),
    () => {
        curtain.value = new Set();
    },
);
const concealed = (index: number) =>
    hasEffect('curtain') && !curtain.value.has(index);
function choose(index: number) {
    if (concealed(index)) {
        curtain.value.add(index);
        return;
    }
    emit('answer', index);
}
const authors = computed(() =>
    props.game.round.participants.map((id, index) => ({
        player: props.room.players.find((p) => p.id === id),
        number: index + 1,
    })),
);
const title = computed(() =>
    props.game.round.trial === 'author' &&
    props.game.phase !== 'writing' &&
    props.game.round.text
        ? t('mini_author_guess')
        : props.game.round.question,
);
const connection = computed(() => props.game.type === 'connection');
const {
    canWrite,
    draft,
    dirty,
    failed,
    input,
    pending,
    save,
    submitting,
    submitBlocked,
    explicit,
} = useRoundDraft(props);
const length = computed(() => Array.from(draft.value).length);
const confirmingPass = ref(false);
watch([draft, canWrite], () => {
    confirmingPass.value = false;
});
function pass() {
    if (draft.value.trim() && !confirmingPass.value) {
        confirmingPass.value = true;
        return;
    }
    confirmingPass.value = false;
    void save(true, true);
}
const responders = (index: number) =>
    props.room.players.filter(
        (player) => props.game.round.answers?.[player.id] === index,
    );
const showChoices = computed(
    () =>
        props.game.round.choices.length &&
        (props.phone || !props.game.round.scene),
);
</script>
<template>
    <div
        class="mini-play"
        :class="{ 'mini-phone': phone }"
        data-testid="mini-play"
    >
        <h1
            v-if="!phone || (connection && game.phase !== 'waiting')"
            class="mini-question"
        >
            {{ title }}
        </h1>
        <ConnectionBoard
            v-if="connection && game.phase !== 'waiting'"
            :game="game"
            :room="room"
            :phone="phone"
        />
        <p
            v-if="
                phone && game.round.trial === 'author' && game.me?.authorNumber
            "
            class="mini-author-number"
        >
            {{ t('mini_your_number', { number: game.me.authorNumber }) }}
        </p>
        <div
            v-if="!connection && !phone && game.phase === 'writing'"
            class="mini-author-roster"
        >
            <div v-for="author in authors" :key="author.number">
                <PlummoAvatar
                    v-if="author.player"
                    :color="author.player.color"
                    :accessories="author.player.accessories"
                />
                <strong>{{ author.number }} · {{ author.player?.name }}</strong>
            </div>
        </div>
        <template v-if="game.phase === 'waiting'">
            <p class="mini-watching" role="status">
                {{ t(connection ? 'connection_waiting' : 'mini_waiting') }}
            </p>
        </template>
        <template v-else-if="game.phase === 'writing'">
            <form
                v-if="canWrite"
                class="mini-writing"
                @submit.prevent="(!connection || length <= 32) && save(true)"
            >
                <label for="mini-text">{{
                    t(
                        connection
                            ? 'connection_entry'
                            : explicit
                              ? 'confession_consent'
                              : 'mini_author_text',
                    )
                }}</label>
                <input
                    v-if="connection"
                    id="mini-text"
                    v-model="draft"
                    type="text"
                    enterkeyhint="send"
                    autocomplete="off"
                    aria-describedby="connection-count"
                    :aria-invalid="length > 32"
                    :disabled="connected === false || submitting"
                    @input="input"
                />
                <RoundTextField
                    v-else
                    id="mini-text"
                    v-model="draft"
                    :maxlength="80"
                    :disabled="connected === false || submitting"
                    @input="input"
                />
                <p
                    v-if="connection"
                    id="connection-count"
                    class="flex justify-between gap-1 text-sm tabular-nums"
                >
                    <span role="status">{{
                        length > 32
                            ? t('connection_too_long')
                            : draft.trim()
                              ? t('connection_private')
                              : ''
                    }}</span>
                    <b class="ml-auto">{{ length }}/32</b>
                </p>
                <p
                    v-else-if="!explicit || draft.trim()"
                    class="text-sm"
                    role="status"
                >
                    {{
                        t(
                            confirmingPass
                                ? 'pass_warning'
                                : explicit
                                  ? 'draft_only'
                                  : pending
                                    ? 'phrase_saving'
                                    : dirty
                                      ? 'phrase_unsaved'
                                      : 'phrase_saved',
                        )
                    }}
                </p>
                <Button
                    v-if="failed && !explicit"
                    type="button"
                    variant="outline"
                    :disabled="busy || pending"
                    @click="save()"
                    >{{ t('phrase_retry') }}</Button
                >
                <Button
                    type="submit"
                    :disabled="
                        submitBlocked ||
                        (explicit && !draft.trim()) ||
                        (connection && length > 32)
                    "
                    >{{
                        t(
                            submitting
                                ? 'answer_sending'
                                : connection
                                  ? 'connection_send'
                                  : explicit
                                    ? 'confession_publish'
                                    : 'phrase_submit',
                        )
                    }}</Button
                >
                <Button
                    v-if="game.type === 'confession'"
                    variant="outline"
                    type="button"
                    :disabled="busy || pending || connected === false"
                    @click="pass"
                    >{{
                        t(confirmingPass ? 'confirm_pass' : 'confession_pass')
                    }}</Button
                >
            </form>
            <div
                v-else-if="phone && connection && game.me?.submitted"
                class="mini-watching"
                role="status"
            >
                <p class="text-sm">
                    {{
                        t(
                            game.me.draft
                                ? 'connection_sent'
                                : 'connection_passed',
                        )
                    }}
                </p>
                <strong class="wrap-anywhere text-primary">{{
                    game.me.draft
                }}</strong>
            </div>
            <div v-else-if="!connection || phone" class="mini-watching">
                <PlummoAvatar
                    color="honey"
                    :accessories="['wizard-hat']"
                    motion="idle"
                />
                <p role="status">
                    {{
                        t(
                            phone
                                ? game.me?.submitted
                                    ? 'phrase_submitted'
                                    : 'next_round_wait'
                                : explicit
                                  ? 'confession_hint'
                                  : 'mini_author_hint',
                        )
                    }}
                </p>
            </div>
            <GameSpotlight
                v-if="phone && connection && canWrite"
                type="connection"
            />
        </template>
        <template v-else>
            <blockquote v-if="!phone && game.round.text" class="mini-secret">
                {{ game.round.text }}
            </blockquote>
            <MiniGameScene
                v-if="!phone && game.round.scene"
                :game="game"
                :now="now"
            />
            <div
                v-if="phone && game.phase === 'observing'"
                class="mini-watching"
            >
                <Eye aria-hidden="true" />
                <p>{{ t('mini_watch_screen') }}</p>
                <PlummoAvatar color="honey" :accessories="['cap']" />
            </div>
            <p
                v-if="phone && !game.me?.eligible && game.phase === 'answer'"
                role="status"
            >
                {{
                    t(
                        game.round.trial === 'author' && game.me?.submitted
                            ? 'mini_author_own'
                            : 'next_round_wait',
                    )
                }}
            </p>
            <TransitionGroup
                v-if="showChoices"
                tag="div"
                name="answer"
                class="game-choices mini-choices"
                :class="{
                    'mini-numbers': ['hide', 'count', 'cups'].includes(
                        game.round.trial,
                    ),
                    'mini-many': choices.length > 4,
                }"
            >
                <div
                    v-for="{ choice, index } in choices"
                    :key="index"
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
                    <component
                        :is="phone ? 'button' : 'div'"
                        :type="phone ? 'button' : undefined"
                        class="choice-face"
                        :data-mini-choice="index"
                        :disabled="
                            phone
                                ? busy ||
                                  connected === false ||
                                  game.bonuses?.eliminated?.includes(index) ||
                                  game.phase !== 'answer' ||
                                  !game.me?.eligible ||
                                  game.me.answered
                                : undefined
                        "
                        @click="phone && choose(index)"
                    >
                        <AnswerTexture :variant="index % 8" />
                        <span
                            v-if="
                                !(phone && game.round.trial === 'author') &&
                                !['hide', 'count', 'cups'].includes(
                                    game.round.trial,
                                )
                            "
                            class="choice-letter"
                            :class="{
                                'answer-upside': phone && hasEffect('alphabet'),
                            }"
                            >{{ String.fromCharCode(65 + index) }}</span
                        >
                        <span v-if="concealed(index)" class="answer-curtain"
                            ><small>{{ t('bonus_reveal') }}</small></span
                        >
                        <span
                            v-if="
                                !phone ||
                                ['author', 'hide', 'count', 'cups'].includes(
                                    game.round.trial,
                                )
                            "
                            class="text-summary"
                            :class="{
                                'answer-upside': hasEffect('alphabet'),
                                'answer-concealed': concealed(index),
                            }"
                            >{{ concealed(index) ? '' : choice }}</span
                        >
                    </component>
                    <div
                        v-if="revealed && responders(index).length"
                        class="choice-plummos"
                    >
                        <PlummoAvatar
                            v-for="player in responders(index)"
                            :key="player.id"
                            :color="player.color"
                            :accessories="player.accessories"
                            :label="player.name"
                        />
                    </div>
                </div>
            </TransitionGroup>
            <p
                v-if="!phone && revealed && !connection"
                class="mini-result"
                role="status"
            >
                {{
                    game.round.correct !== null
                        ? t('mini_correct', {
                              answer:
                                  game.round.choices[game.round.correct] ?? '',
                          })
                        : t('mini_empty')
                }}
            </p>
            <p v-if="phone && game.me?.answered && !revealed" role="status">
                {{ t('answer_saved') }}
            </p>
            <p
                v-if="phone && revealed && !connection"
                class="font-black"
                role="status"
            >
                {{ t('round_points', { count: game.me?.points ?? 0 }) }}
            </p>
        </template>
    </div>
</template>
