<script setup lang="ts">
import { ChevronRight, Play } from '@lucide/vue';
import {
    setupKey,
    stockIssue,
    gameName,
    gameModes,
    setupLabels,
    estimatedMinutes,
    requiredContents,
    setupSelection,
    usesPacks,
} from '@/lib/setup';
import { useGameOptions } from '@/composables/useGameOptions';
import { computed, ref, watch } from 'vue';
import {
    SlidersHorizontal,
    Timer,
    Layers,
    Shuffle,
    Heart,
    Repeat,
    Gift,
} from '@lucide/vue';
import { Button } from '@/components/ui/button';
import GameModePicker from '@/components/GameModePicker.vue';
import GameContentPicker from '@/components/GameContentPicker.vue';
import GameRules from '@/components/GameRules.vue';
import type { MiniTrial, GameSetupState, GameType } from '@/types/rooms';
import { useTranslations } from '@/composables/useTranslations';
const props = defineProps<{
    code: string;
    busy: boolean;
    hasReady?: boolean;
    canStart?: boolean;
    initialSetup?: GameSetupState | null;
    recover?: boolean;
    playerCount?: number;
    audioReady?: boolean;
    initialPacks?: number[];
    initialType?: GameType;
}>();
const emit = defineEmits<{
    start: [settings: object];
    change: [settings: GameSetupState];
}>();
const { t } = useTranslations('rooms');
const packSummary = computed(() =>
    selected.value.length
        ? selected.value.length === 1
            ? t('pack_selected')
            : t('packs_selected', { count: selected.value.length })
        : t('packs_all'),
);
const trials: MiniTrial[] = ['memory', 'hide', 'count', 'cups', 'author'];
const selectedTrials = ref<MiniTrial[]>(props.initialSetup?.trials ?? trials);
const playableTrials = computed(() =>
    trials.filter((id) => id !== 'author' || connectedPlayers.value >= 3),
);
const activeTrials = computed(() =>
    selectedTrials.value.filter((id) => playableTrials.value.includes(id)),
);
const selected = ref<number[]>(
    props.initialPacks ?? props.initialSetup?.packs ?? [],
);
const gameType = ref<GameType>(
    props.initialType ?? props.initialSetup?.type ?? 'quiz',
);
const variant = ref(props.initialSetup?.variant ?? 'mixed');
const intimacy = ref(props.initialSetup?.intimacy ?? 'light');
const settings = ref<Record<GameType, { rounds: number; duration: number }>>(
    structuredClone(gameModes),
);
if (props.initialSetup && !props.recover) {
    settings.value[props.initialSetup.type] = {
        rounds: props.initialSetup.rounds,
        duration: props.initialSetup.duration,
    };
}
const timing = computed(() => settings.value[gameType.value]);
const tours = computed(() =>
    ['drawing', 'phrase', 'tribunal', 'affinity'].includes(gameType.value),
);
const roundRange = computed(() => (tours.value ? [1, 5] : [5, 30]));
const durationRange = computed(() => [
    ['drawing', 'phrase', 'bluff'].includes(gameType.value) ? 30 : 10,
    [
        'mini_games',
        'confession',
        'connection',
        'tribunal',
        'social',
        'affinity',
        'impostor',
    ].includes(gameType.value)
        ? 60
        : 150,
]);
function outside(value: number, [min, max]: number[]) {
    return !Number.isInteger(value) || value < min || value > max;
}
const invalidTiming = computed(
    () =>
        gameType.value !== 'chain' &&
        ((gameType.value !== 'confession' &&
            outside(timing.value.rounds, roundRange.value)) ||
            outside(timing.value.duration, durationRange.value)),
);
const labels = computed(() => setupLabels(gameType.value));
const required = computed(() =>
    requiredContents(
        gameType.value,
        connectedPlayers.value,
        timing.value.rounds,
        !!props.recover || repeats.value,
    ),
);
const repeats = ref(props.initialSetup?.allow_repeats ?? false);
const supportsBonuses = computed(
    () =>
        ['quiz', 'blind_test', 'drawing'].includes(gameType.value) ||
        (gameType.value === 'mini_games' &&
            activeTrials.value.some((id) => id !== 'author')),
);
const {
    packs,
    availability,
    distinctSongs,
    connectedPlayers,
    loading,
    failed,
    retry,
} = useGameOptions(props, gameType, selected);
const bonuses = ref(
    supportsBonuses.value && (props.playerCount ?? 0) > 1
        ? (props.initialSetup?.bonuses ?? true)
        : true,
);
const count = computed(
    () =>
        (repeats.value
            ? availability.value?.total
            : availability.value?.unseen) ?? 0,
);
const shortage = computed(() =>
    stockIssue(
        gameType.value,
        distinctSongs.value,
        count.value,
        required.value,
    ),
);
const valid = computed(() => {
    if (
        !props.recover &&
        connectedPlayers.value < gameModes[gameType.value].minimum
    )
        return false;
    if (gameType.value === 'mini_games') return activeTrials.value.length > 0;
    if (!usesPacks(gameType.value)) return true;
    if (gameType.value === 'blind_test' && !props.recover && !props.audioReady)
        return false;
    return !!availability.value && !shortage.value;
});
watch(
    () => props.playerCount,
    (players) => {
        if (
            !props.recover &&
            players !== undefined &&
            players < gameModes[gameType.value].minimum
        ) {
            previous.value = null;
            gameType.value = 'quiz';
        }
    },
    { flush: 'sync' },
);
const draft = computed<GameSetupState>(() => ({
    type: gameType.value,
    ...(gameType.value === 'connection' ? { variant: variant.value } : {}),
    ...(gameType.value === 'confession' ? { intimacy: intimacy.value } : {}),
    ...setupSelection(
        gameType.value,
        selected.value,
        repeats.value,
        activeTrials.value,
    ),
    rounds: timing.value.rounds,
    duration: timing.value.duration,
    bonuses:
        supportsBonuses.value && bonuses.value && connectedPlayers.value > 1,
}));
const previous = ref<GameSetupState | null>(null);
const options = ref(false);
const configuring = computed(() => !!previous.value);
function submit() {
    if (options.value) return;
    if (configuring.value) {
        previous.value = null;
        return;
    }
    const settings = { ...draft.value };
    if (props.recover) delete settings.bonuses;
    emit('start', settings);
}
function configure() {
    options.value = false;
    previous.value = {
        ...draft.value,
        trials: [...selectedTrials.value],
        packs: [...selected.value],
        allow_repeats: repeats.value,
        bonuses: bonuses.value,
    };
}
function cancel() {
    const old = previous.value;
    if (!old) return;
    timing.value.rounds = old.rounds;
    timing.value.duration = old.duration;
    selected.value = old.packs ?? [];
    selectedTrials.value = old.trials ?? [];
    repeats.value = !!old.allow_repeats;
    bonuses.value = !!old.bonuses;
    if (old.variant) variant.value = old.variant;
    if (old.intimacy) intimacy.value = old.intimacy;
    previous.value = null;
}
let published = props.initialSetup ? setupKey(props.initialSetup) : '';
watch(
    [draft, configuring],
    ([value, editing]) => {
        if (props.recover || editing || published === setupKey(value)) return;
        published = setupKey(value);
        emit('change', value);
    },
    { immediate: true, deep: true },
);
</script>
<template>
    <form
        class="game-panel setup-board"
        :aria-busy="busy"
        @submit.prevent="submit"
    >
        <template v-if="!options && !configuring && !recover">
            <div class="lobby-title">
                <h1>{{ t(gameName(gameType)) }}</h1>
                <p>
                    {{
                        gameType === 'chain'
                            ? t('chain_name')
                            : t(
                                  timing.rounds === 1
                                      ? 'lobby_round'
                                      : 'lobby_rounds',
                                  { count: timing.rounds },
                              )
                    }}
                    · {{ t(draft.bonuses ? 'lobby_with' : 'lobby_without') }}
                </p>
            </div>
            <Button
                type="button"
                class="lobby-options"
                data-lobby-options
                @click="options = true"
                ><SlidersHorizontal />{{ t('lobby_setup') }}<ChevronRight
            /></Button>
        </template>
        <div v-else class="setup-heading">
            <h2 class="text-2xl">
                {{
                    t(
                        recover
                            ? 'recover_packs'
                            : configuring
                              ? 'setup_options'
                              : labels.launch,
                    )
                }}
            </h2>
            <GameRules :live="false" :type="gameType" :trials="activeTrials" />
        </div>
        <div
            class="setup-main"
            :class="{ 'lobby-notices': !options && !configuring && !recover }"
            :data-theme-game="gameType"
        >
            <div
                v-if="options || configuring || recover"
                class="setup-fields"
                :class="{ 'setup-summary': !configuring && !recover }"
            >
                <template v-if="!configuring">
                    <GameModePicker
                        v-model="gameType"
                        :connected-players="connectedPlayers"
                        :recover="recover"
                        :has-ready="hasReady"
                        @selected="options = false"
                    />
                    <slot v-if="!recover" name="modes" />
                    <Button
                        v-if="!recover"
                        type="button"
                        variant="outline"
                        data-settings
                        @click="configure"
                        ><SlidersHorizontal />{{ t('setup_options') }}</Button
                    ></template
                >
                <template v-if="recover || configuring">
                    <GameContentPicker
                        v-if="usesPacks(gameType) || gameType === 'mini_games'"
                        v-model:selected="selected"
                        v-model:selected-trials="selectedTrials"
                        :game-type="gameType"
                        :packs="packs"
                        :loading="loading"
                        :playable-trials="playableTrials"
                        :summary="
                            gameType === 'mini_games'
                                ? t('mini_selected', {
                                      count: activeTrials.length,
                                  })
                                : packSummary
                        "
                    />
                    <label
                        v-if="gameType === 'connection'"
                        style="grid-column: 1/-1"
                        class="setup-field font-bold"
                    >
                        <span class="flex items-center gap-1"
                            ><Shuffle
                                class="size-4 shrink-0"
                                aria-hidden="true"
                            />{{ t('connection_variant') }}</span
                        >
                        <select
                            v-model="variant"
                            class="rounded-md border p-2"
                            data-testid="connection-variant"
                        >
                            <option
                                v-for="mode in [
                                    'mixed',
                                    'telepathy',
                                    'original',
                                    'duo',
                                    'unanimous',
                                ]"
                                :key="mode"
                                :value="mode"
                            >
                                {{ t('connection_' + mode) }}
                            </option>
                        </select>
                    </label>
                    <template v-if="!recover && gameType !== 'chain'">
                        <label
                            v-if="gameType === 'confession'"
                            class="setup-field font-bold"
                        >
                            <span class="flex items-center gap-1"
                                ><Heart
                                    class="size-4 shrink-0"
                                    aria-hidden="true"
                                />{{ t('confession_level') }}</span
                            >
                            <select
                                v-model="intimacy"
                                class="rounded-md border p-2"
                            >
                                <option value="light">
                                    {{ t('confession_light') }}
                                </option>
                                <option value="bold">
                                    {{ t('confession_bold') }}
                                </option>
                            </select>
                        </label>
                        <label v-else class="setup-field font-bold"
                            ><span class="flex items-center gap-1"
                                ><Layers
                                    class="size-4 shrink-0"
                                    aria-hidden="true"
                                />{{ t(labels.count) }}</span
                            >
                            <div class="setting-number">
                                <input
                                    id="game-rounds"
                                    v-model.number="timing.rounds"
                                    type="number"
                                    inputmode="numeric"
                                    :min="roundRange[0]"
                                    :max="roundRange[1]"
                                    :aria-invalid="
                                        outside(timing.rounds, roundRange)
                                    "
                                    required
                                    class="w-full"
                                /><small>{{ roundRange.join('–') }}</small>
                            </div></label
                        ><label class="setup-field font-bold"
                            ><span class="flex items-center gap-1"
                                ><Timer
                                    class="size-4 shrink-0"
                                    aria-hidden="true"
                                />{{ t(labels.duration) }}</span
                            >
                            <div class="setting-number">
                                <input
                                    id="game-duration"
                                    v-model.number="timing.duration"
                                    type="number"
                                    inputmode="numeric"
                                    :min="durationRange[0]"
                                    :max="durationRange[1]"
                                    :aria-invalid="
                                        outside(timing.duration, durationRange)
                                    "
                                    required
                                    class="w-full"
                                /><small>{{ durationRange.join('–') }}</small>
                            </div></label
                        >
                    </template>
                </template>
            </div>
            <div class="setup-details">
                <p v-if="configuring && hasReady">{{ t('setup_reset') }}</p>
                <p v-if="options" class="font-bold">
                    {{
                        gameType === 'chain'
                            ? t(gameName(gameType))
                            : t('setup_time', {
                                  count: timing.rounds,
                                  seconds: timing.duration,
                              })
                    }}
                    <span v-if="gameType === 'connection'">
                        · {{ t('connection_' + variant) }}</span
                    ><span v-else-if="gameType === 'confession'">
                        · {{ t('confession_' + intimacy) }}</span
                    ><span v-else-if="gameType === 'mini_games'">
                        ·
                        {{
                            t('mini_selected', { count: activeTrials.length })
                        }}</span
                    ><span v-else-if="gameType !== 'chain'">
                        · {{ packSummary }}</span
                    >
                    <span v-if="draft.bonuses"> · {{ t('bonus_enable') }}</span>
                    <span v-if="draft.allow_repeats">
                        · {{ t('setup_repeats') }}</span
                    >
                </p>
                <p v-if="options && valid" class="text-sm setup-estimate">
                    {{
                        t('estimated_minutes', {
                            count: estimatedMinutes(draft, connectedPlayers),
                        })
                    }}
                </p>
                <p
                    v-if="
                        (options || configuring) &&
                        valid &&
                        gameType === 'drawing'
                    "
                    class="text-sm"
                >
                    {{
                        t('drawing_setup_count', {
                            count: connectedPlayers * timing.rounds,
                            players: connectedPlayers,
                            tours: timing.rounds,
                        })
                    }}
                </p>
                <label
                    v-if="(configuring || recover) && usesPacks(gameType)"
                    class="flex gap-3 text-sm"
                    ><input v-model="repeats" type="checkbox" /><Repeat
                        class="size-5 shrink-0"
                        aria-hidden="true"
                    />{{ t('allow_repeats') }}</label
                >
                <label
                    v-if="configuring && supportsBonuses"
                    class="flex gap-3 text-sm"
                    ><input
                        v-model="bonuses"
                        :disabled="connectedPlayers < 2"
                        type="checkbox"
                    /><Gift class="size-5 shrink-0" aria-hidden="true" />{{
                        t(connectedPlayers < 2 ? 'bonus_group' : 'bonus_enable')
                    }}</label
                >
                <p
                    v-if="
                        (options || configuring || recover) &&
                        gameType === 'tribunal'
                    "
                    class="text-sm"
                >
                    {{
                        t('tribunal_setup_count', {
                            count: connectedPlayers * timing.rounds,
                            players: connectedPlayers,
                        })
                    }}
                </p>
                <p v-if="gameType === 'mini_games' && !valid" role="status">
                    {{ t('mini_none') }}
                </p>
                <p
                    v-if="availability && (configuring || recover || shortage)"
                    class="text-sm"
                >
                    {{
                        t(labels.available, {
                            unseen: availability.unseen,
                            total: availability.total,
                        })
                    }}
                </p>
                <p
                    v-if="availability && shortage"
                    role="status"
                    class="text-sm"
                >
                    {{
                        t(
                            gameType === 'phrase' &&
                                !recover &&
                                connectedPlayers < 3
                                ? 'phrase_minimum'
                                : gameType === 'drawing' &&
                                    !recover &&
                                    connectedPlayers < 2
                                  ? 'drawing_minimum'
                                  : shortage,
                        )
                    }}
                </p>
            </div>
        </div>
        <p
            v-if="gameType === 'blind_test' && !recover && !audioReady"
            role="status"
        >
            {{ t('blind_audio_prepare') }}
        </p>
        <p v-if="failed" role="alert">
            {{ t('room_error') }}
            <Button type="button" variant="outline" @click="retry">{{
                t('retry')
            }}</Button>
        </p>
        <div v-if="configuring" class="flex gap-2">
            <Button type="button" variant="outline" @click="cancel">{{
                t('cancel')
            }}</Button
            ><Button
                class="flex-1"
                data-apply
                type="submit"
                :disabled="
                    invalidTiming ||
                    loading ||
                    failed ||
                    (gameType === 'mini_games' && !activeTrials.length)
                "
                >{{ t('setup_apply') }}</Button
            >
        </div>
        <Button v-if="options" type="button" @click="options = false">{{
            t('back')
        }}</Button>
        <slot v-if="!recover && !configuring && !options" name="readiness" />
        <Button
            v-if="!configuring && !options"
            type="submit"
            class="setup-launch"
            :disabled="busy || loading || !valid || (!recover && !canStart)"
            >{{ t(recover ? 'recover_game' : 'lobby_start')
            }}<Play v-if="!recover"
        /></Button>
    </form>
</template>

<style scoped>
.setting-number {
    position: relative;
}
.setting-number input {
    padding-right: 3.8rem;
    appearance: textfield;
}
.setting-number input::-webkit-inner-spin-button {
    appearance: none;
}
.setting-number small {
    position: absolute;
    inset-inline-end: 0.6rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--ink);
    font-size: 0.8rem;
    pointer-events: none;
}
.setting-number input:invalid + small {
    color: #b71b3f;
    text-decoration: underline;
}
.setting-number input:invalid {
    border-color: #b71b3f;
}
@container (height < 405px) {
    .setup-main > :deep(.spotlight) {
        display: none;
    }
    .setup-main .setup-details {
        gap: 3px;
        font-size: 14px;
        line-height: 1.2;
    }
}
</style>
