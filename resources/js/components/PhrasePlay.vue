<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { vFitText } from '@/lib/fitText';
import { useRoundDraft } from './useRoundDraft';

import RoundTextField from '@/components/RoundTextField.vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { PhraseGameState, DrawingSender, RoomState } from '@/types/rooms';
const props = defineProps<{
    game: PhraseGameState;
    room: RoomState;
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    send?: DrawingSender;
}>();
const { t } = useTranslations('rooms');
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
    action: sendAction,
} = useRoundDraft(props);
const author = (id?: number) =>
    props.room.ranking.find((player) => player.id === id);
function suffix(text: string) {
    const prefix = props.game.round.prompt + ' ';
    return text.startsWith(prefix) ? text.slice(prefix.length) : text;
}
</script>
<template>
    <div
        v-show="!['paused', 'resuming'].includes(game.phase)"
        class="phrase-scene"
        :class="{ composing: game.phase === 'writing' }"
    >
        <h1
            v-if="!phone"
            v-fit-text="game.round.prompt"
            class="text-summary text-xl leading-tight lg:text-3xl"
        >
            {{ game.round.prompt }}
        </h1>

        <template v-if="game.phase === 'writing'">
            <form v-if="canWrite" @submit.prevent="save(true)">
                <label for="phrase-suffix" class="font-bold">{{
                    t('phrase_suffix')
                }}</label>
                <RoundTextField
                    id="phrase-suffix"
                    v-model="draft"
                    :maxlength="150"
                    :disabled="connected === false || submitting"
                    @input="input"
                />
                <p class="mt-2 text-sm" aria-live="polite">
                    {{
                        t(
                            pending
                                ? 'phrase_saving'
                                : dirty
                                  ? 'phrase_unsaved'
                                  : 'phrase_saved',
                        )
                    }}
                </p>
                <p v-if="failed" class="mt-3" role="alert">
                    {{ t('phrase_save_error') }}
                </p>
                <Button
                    v-if="failed"
                    type="button"
                    class="mt-3"
                    variant="outline"
                    :disabled="busy || pending"
                    @click="save()"
                    >{{ t('phrase_retry') }}</Button
                >
                <Button
                    class="mt-2 w-full"
                    type="submit"
                    :disabled="submitBlocked"
                    >{{
                        t(submitting ? 'answer_sending' : 'phrase_submit')
                    }}</Button
                >
            </form>
            <p v-else class="text-xl font-semibold" role="status">
                {{
                    t(
                        phone && !game.me?.eligible
                            ? 'next_round_wait'
                            : phone && game.me?.submitted
                              ? 'phrase_submitted'
                              : 'phrase_writing',
                    )
                }}
            </p>
        </template>
        <template v-else-if="game.phase === 'presenting'">
            <p class="text-sm font-semibold">{{ t('phrase_presenting') }}</p>
            <template v-if="!phone"
                ><blockquote
                    v-for="entry in game.round.entries"
                    :key="entry.id"
                    class="rounded-2xl bg-accent/30 p-3 text-xl font-bold"
                >
                    <span v-fit-text="entry.text" class="text-summary">{{
                        suffix(entry.text)
                    }}</span>
                </blockquote></template
            >
        </template>
        <template v-else>
            <h2 class="text-lg font-bold">
                {{
                    t(game.phase === 'voting' ? 'phrase_vote' : 'phrase_reveal')
                }}
            </h2>
            <div class="game-choices">
                <article
                    v-for="(entry, index) in game.round.entries"
                    :key="entry.id"
                    v-button-shape
                    :data-color="index % 8"
                    class="game-choice"
                    :class="{
                        chosen: game.me?.choice === entry.id,
                        'own-phrase':
                            phone &&
                            game.phase === 'voting' &&
                            entry.id === game.me?.ownEntry,
                    }"
                >
                    <button
                        v-if="phone && game.phase === 'voting'"
                        type="button"
                        class="choice-face"
                        :data-testid="'phrase-entry-' + entry.id"
                        :disabled="
                            busy ||
                            connected === false ||
                            !game.me?.eligible ||
                            game.me?.voted ||
                            entry.id === game.me?.ownEntry
                        "
                        @click="sendAction('vote', { choice: entry.id })"
                    >
                        <span class="choice-letter">{{
                            String.fromCharCode(65 + index)
                        }}</span
                        ><small v-if="entry.id === game.me?.ownEntry">{{
                            t('phrase_own')
                        }}</small>
                    </button>
                    <div
                        v-else
                        :data-testid="'phrase-entry-' + entry.id"
                        class="choice-face"
                    >
                        <span class="choice-letter">{{
                            String.fromCharCode(65 + index)
                        }}</span
                        ><span
                            v-if="!phone"
                            v-fit-text="entry.text"
                            class="text-summary"
                            >{{ suffix(entry.text) }}</span
                        >
                        <div
                            v-if="entry.author !== undefined"
                            class="flex items-center gap-1"
                        >
                            <PlummoAvatar
                                v-if="author(entry.author)"
                                :color="author(entry.author)!.color"
                                :accessories="author(entry.author)!.accessories"
                                class="w-6 shrink-0"
                            />
                            <div class="min-w-0 text-[10px]">
                                <p class="text-summary">
                                    {{ author(entry.author)?.name }}
                                </p>
                                <p>
                                    {{
                                        t('phrase_votes', {
                                            count: entry.votes ?? 0,
                                            points: entry.points ?? 0,
                                        })
                                    }}
                                </p>
                            </div>
                        </div>
                    </div>
                </article>
            </div>
            <p
                v-if="phone && game.phase === 'voting' && game.me?.voted"
                class="text-sm font-bold"
                role="status"
            >
                {{ t('phrase_vote_saved') }}
            </p>
        </template>
    </div>
</template>
