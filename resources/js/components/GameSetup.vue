<script setup lang="ts">
import GameSpotlight from '@/components/GameSpotlight.vue';
import { setupKey, stockIssue } from '@/lib/setup';
import { computed, onMounted, ref, watch, onUnmounted } from 'vue';
import {
    ChevronsUpDown,
    SlidersHorizontal,
    Cable,
    Speech,
    Brain,
    Music,
    Pencil,
    MessageSquare,
    Check,
    Shapes,
    Gavel,
    VenetianMask,
    Users,
    Heart,
    Fingerprint,
    GalleryHorizontalEnd,
} from '@lucide/vue';
import PagedList from '@/components/PagedList.vue';
import TextReader from '@/components/TextReader.vue';
import { useMediaQuery } from '@vueuse/core';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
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
const choosingPacks = ref(false);
const choosingGame = ref(false);
const games = [
    { type: 'social', label: 'social_name', icon: Users },
    { type: 'affinity', label: 'affinity_name', icon: Heart },
    { type: 'impostor', label: 'impostor_name', icon: Fingerprint },
    { type: 'chain', label: 'chain_name', icon: GalleryHorizontalEnd },
    { type: 'bluff', label: 'bluff_name', icon: VenetianMask },
    { type: 'tribunal', label: 'tribunal_name', icon: Gavel },
    { type: 'quiz', label: 'quiz_name', icon: Brain },
    { type: 'blind_test', label: 'blind_name', icon: Music },
    { type: 'drawing', label: 'drawing_short', icon: Pencil },
    { type: 'mini_games', label: 'mini_name', icon: Shapes },
    { type: 'connection', label: 'connection_name', icon: Cable },
    { type: 'confession', label: 'confession_name', icon: Speech },
    { type: 'phrase', label: 'phrase_short', icon: MessageSquare },
] as const;
const orderedGames = computed(() =>
    [...games].sort(
        (a, b) =>
            Number(b.type === gameType.value) -
            Number(a.type === gameType.value),
    ),
);
const gameLabel = computed(() =>
    t(games.find((game) => game.type === gameType.value)!.label),
);
const desktop = useMediaQuery('(min-width: 768px)');
const ui = useTranslations('interface');
const packSummary = computed(() =>
    selected.value.length
        ? selected.value.length === 1
            ? t('pack_selected')
            : t('packs_selected', { count: selected.value.length })
        : t('packs_all'),
);
const trials = [
    { id: 'memory', label: 'mini_memory', icon: Brain },
    { id: 'hide', label: 'mini_hide', icon: Shapes },
    { id: 'count', label: 'mini_count_name', icon: Check },
    { id: 'cups', label: 'mini_cups', icon: Shapes },
    { id: 'author', label: 'mini_author', icon: MessageSquare },
] as const;
const selectedTrials = ref<MiniTrial[]>(
    props.initialSetup?.trials ?? trials.map((trial) => trial.id),
);
const playableTrials = computed(() =>
    trials.filter(
        (trial) => trial.id !== 'author' || connectedPlayers.value >= 3,
    ),
);
const activeTrials = computed(() =>
    selectedTrials.value.filter((id) =>
        playableTrials.value.some((trial) => trial.id === id),
    ),
);
const packs = ref<{ id: number; name: string }[]>([]);
const selected = ref<number[]>(
    props.initialPacks ?? props.initialSetup?.packs ?? [],
);
const availability = ref<{ total: number; unseen: number } | null>(null);
const gameType = ref<GameType>(
    props.initialType ?? props.initialSetup?.type ?? 'quiz',
);
const variant = ref(props.initialSetup?.variant ?? 'mixed');
const intimacy = ref(props.initialSetup?.intimacy ?? 'light');
const settings = ref({
    connection: { rounds: 5, duration: 20 },
    confession: { rounds: 1, duration: 15 },
    social: { rounds: 5, duration: 15 },
    affinity: { rounds: 1, duration: 15 },
    impostor: { rounds: 5, duration: 15 },
    chain: { rounds: 4, duration: 30 },
    bluff: { rounds: 5, duration: 60 },
    tribunal: { rounds: 1, duration: 20 },
    mini_games: { rounds: 10, duration: 20 },
    quiz: { rounds: 5, duration: 30 },
    blind_test: { rounds: 10, duration: 30 },
    drawing: { rounds: 1, duration: 90 },
    phrase: { rounds: 1, duration: 60 },
});
if (props.initialSetup && !props.recover) {
    settings.value[props.initialSetup.type] = {
        rounds: props.initialSetup.rounds,
        duration: props.initialSetup.duration,
    };
}
const rounds = computed({
    get: () => settings.value[gameType.value].rounds,
    set: (value) => {
        settings.value[gameType.value].rounds = value;
    },
});
const duration = computed({
    get: () => settings.value[gameType.value].duration,
    set: (value) => {
        settings.value[gameType.value].duration = value;
    },
});
const fetchedPlayers = ref(0);
const connectedPlayers = computed(
    () => props.playerCount ?? fetchedPlayers.value,
);
function minimum(type: GameType) {
    if (type === 'drawing' || type === 'connection') return 2;
    if (type === 'impostor' || type === 'chain') return 4;
    return [
        'phrase',
        'tribunal',
        'bluff',
        'social',
        'affinity',
        'confession',
    ].includes(type)
        ? 3
        : 1;
}
const playableGames = computed(() =>
    games.filter((game) => connectedPlayers.value >= minimum(game.type)),
);
const labels = computed(() =>
    [
        'social',
        'affinity',
        'impostor',
        'chain',
        'confession',
        'connection',
    ].includes(gameType.value)
        ? {
              launch: gameType.value + '_name',
              available: 'tribunal_topics',
              count:
                  gameType.value === 'affinity'
                      ? 'tribunal_tours'
                      : 'bluff_rounds',
              duration:
                  gameType.value === 'connection'
                      ? 'mini_duration'
                      : 'social_duration',
              start: gameType.value + '_start',
          }
        : gameType.value === 'bluff'
          ? {
                launch: 'launch_bluff',
                available: 'available_bluffs',
                count: 'bluff_rounds',
                duration: 'bluff_duration',
                start: 'start_bluff',
            }
          : gameType.value === 'tribunal'
            ? {
                  launch: 'launch_tribunal',
                  available: 'tribunal_topics',
                  count: 'tribunal_tours',
                  duration: 'tribunal_duration',
                  start: 'start_tribunal',
              }
            : gameType.value === 'mini_games'
              ? {
                    launch: 'launch_mini',
                    available: 'mini_selected',
                    count: 'mini_count',
                    duration: 'mini_duration',
                    start: 'start_mini',
                }
              : gameType.value === 'phrase'
                ? {
                      launch: 'launch_phrase',
                      available: 'available_phrases',
                      count: 'phrase_tours',
                      duration: 'phrase_duration',
                      start: 'start_phrase',
                  }
                : gameType.value === 'drawing'
                  ? {
                        launch: 'launch_drawing',
                        available: 'available_words',
                        count: 'drawing_tours',
                        duration: 'drawing_duration',
                        start: 'start_drawing',
                    }
                  : gameType.value === 'quiz'
                    ? {
                          launch: 'launch_quiz',
                          available: 'available_questions',
                          count: 'question_count',
                          duration: 'answer_duration',
                          start: 'start_game',
                      }
                    : {
                          launch: 'launch_blind',
                          available: 'available_clips',
                          count: 'clip_count',
                          duration: 'clip_duration',
                          start: 'start_blind',
                      },
);
const required = computed(() =>
    gameType.value === 'drawing'
        ? props.recover || repeats.value
            ? 3
            : connectedPlayers.value * rounds.value * 3
        : props.recover || repeats.value
          ? 1
          : gameType.value === 'tribunal' || gameType.value === 'affinity'
            ? connectedPlayers.value * rounds.value
            : rounds.value,
);
const distinctSongs = ref<number | null>(null);
const repeats = ref(props.initialSetup?.allow_repeats ?? false);
const bonuses = ref(props.initialSetup?.bonuses ?? false);
const loading = ref(true);
const error = ref('');
let controller: AbortController | undefined;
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
const valid = computed(() =>
    ['chain', 'confession', 'connection'].includes(gameType.value)
        ? connectedPlayers.value >= minimum(gameType.value)
        : gameType.value === 'mini_games'
          ? connectedPlayers.value >= 1 && activeTrials.value.length > 0
          : !!availability.value &&
            !shortage.value &&
            (props.recover ||
                connectedPlayers.value >= minimum(gameType.value)) &&
            (gameType.value !== 'blind_test' ||
                props.recover ||
                props.audioReady === true),
);
async function load() {
    controller?.abort();
    const current = new AbortController();
    controller = current;
    loading.value = true;
    availability.value = null;
    error.value = '';
    try {
        const response = await fetch(`/rooms/${props.code}/game-options`, {
            method: 'POST',
            signal: current.signal,
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN':
                    document.querySelector<HTMLMetaElement>(
                        'meta[name="csrf-token"]',
                    )?.content ?? '',
            },
            body: JSON.stringify({
                type: gameType.value,
                ...(gameType.value !== 'mini_games' && selected.value.length
                    ? { packs: selected.value }
                    : {}),
            }),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller !== current) return;
        packs.value = data.packs;
        fetchedPlayers.value = data.connectedPlayers;
        const retained = selected.value.filter((id) =>
            packs.value.some((pack) => pack.id === id),
        );
        if (retained.length !== selected.value.length) {
            selected.value = retained;
            return;
        }
        distinctSongs.value = data.distinctSongs;
        availability.value = data.availability;
    } catch {
        if (!current.signal.aborted) error.value = t('room_error');
    } finally {
        if (controller === current) loading.value = false;
    }
}
watch(selected, () => void load());
watch(gameType, () => {
    selected.value = [];
    void load();
});
watch(
    () => props.playerCount,
    () => {
        if (
            !props.recover &&
            !playableGames.value.some((game) => game.type === gameType.value)
        ) {
            previous.value = null;
            gameType.value = 'quiz';
        }
        void load();
    },
);
const draft = computed<GameSetupState>(() => ({
    type: gameType.value,
    ...(gameType.value === 'connection' ? { variant: variant.value } : {}),
    ...(gameType.value === 'confession' ? { intimacy: intimacy.value } : {}),
    ...(gameType.value === 'mini_games'
        ? { trials: activeTrials.value }
        : {
              packs: selected.value,
              allow_repeats: gameType.value !== 'chain' && repeats.value,
          }),
    rounds: rounds.value,
    duration: duration.value,
    bonuses: bonuses.value && connectedPlayers.value > 1,
}));
const previous = ref<GameSetupState | null>(null);
const configuring = computed(() => !!previous.value);
function submit() {
    if (configuring.value) {
        previous.value = null;
        return;
    }
    const settings = { ...draft.value };
    if (props.recover) delete settings.bonuses;
    emit('start', settings);
}
function configure() {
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
    rounds.value = old.rounds;
    duration.value = old.duration;
    selected.value = old.packs ?? [];
    selectedTrials.value = old.trials ?? [];
    repeats.value = !!old.allow_repeats;
    bonuses.value = !!old.bonuses;
    if (old.variant) variant.value = old.variant;
    if (old.intimacy) intimacy.value = old.intimacy;
    previous.value = null;
}
function choose(type: GameType) {
    if (
        type !== gameType.value &&
        props.hasReady &&
        !window.confirm(t('setup_switch') + ' ' + t('setup_reset'))
    )
        return;
    gameType.value = type;
    choosingGame.value = false;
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
onMounted(() => void load());
onUnmounted(() => controller?.abort());
</script>
<template>
    <form
        class="game-panel setup-board"
        :aria-busy="busy"
        @submit.prevent="submit"
    >
        <div class="setup-heading">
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
            <GameRules :type="gameType" :trials="activeTrials" />
        </div>
        <div class="setup-main" :data-theme-game="gameType">
            <GameSpotlight v-if="!configuring && !recover" :type="gameType" />
            <div
                class="setup-fields"
                :class="{ 'setup-summary': !configuring && !recover }"
            >
                <template v-if="!configuring">
                    <label class="setup-type" for="game-type">
                        <span class="font-bold">{{ t('game_type') }}</span>
                        <Button
                            id="game-type"
                            type="button"
                            variant="outline"
                            data-choose-game
                            aria-haspopup="dialog"
                            :aria-expanded="choosingGame"
                            :disabled="recover"
                            @click="choosingGame = true"
                        >
                            <component
                                :is="
                                    games.find((g) => g.type === gameType)?.icon
                                "
                            />{{ gameLabel }}<ChevronsUpDown />
                        </Button>
                    </label>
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
                    <div
                        v-if="
                            gameType !== 'chain' &&
                            gameType !== 'confession' &&
                            gameType !== 'connection'
                        "
                        class="setup-pack-choice col-span-full"
                    >
                        <span class="font-bold">{{
                            t(
                                gameType === 'mini_games'
                                    ? 'mini_trials'
                                    : 'packs_label',
                            )
                        }}</span>
                        <Button
                            type="button"
                            variant="outline"
                            data-choose-packs
                            @click="choosingPacks = true"
                            >{{
                                gameType === 'mini_games'
                                    ? t('mini_selected', {
                                          count: activeTrials.length,
                                      })
                                    : packSummary
                            }}</Button
                        >
                    </div>
                    <label
                        v-if="gameType === 'connection'"
                        style="grid-column: 1/-1"
                        class="setup-field font-bold"
                    >
                        <span>{{ t('connection_variant') }}</span>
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
                            <span>{{ t('confession_level') }}</span>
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
                            ><span>{{ t(labels.count) }}</span
                            ><input
                                id="game-rounds"
                                v-model.number="rounds"
                                type="number"
                                :min="
                                    [
                                        'drawing',
                                        'phrase',
                                        'tribunal',
                                        'affinity',
                                    ].includes(gameType)
                                        ? 1
                                        : 5
                                "
                                :max="
                                    [
                                        'drawing',
                                        'phrase',
                                        'tribunal',
                                        'affinity',
                                    ].includes(gameType)
                                        ? 5
                                        : 30
                                "
                                required
                                class="w-full" /></label
                        ><label class="setup-field font-bold"
                            ><span>{{ t(labels.duration) }}</span
                            ><input
                                id="game-duration"
                                v-model.number="duration"
                                type="number"
                                :min="
                                    ['drawing', 'phrase', 'bluff'].includes(
                                        gameType,
                                    )
                                        ? 30
                                        : 10
                                "
                                :max="
                                    [
                                        'mini_games',
                                        'confession',
                                        'connection',
                                        'tribunal',
                                        'social',
                                        'affinity',
                                        'impostor',
                                    ].includes(gameType)
                                        ? 60
                                        : 150
                                "
                                required
                                class="w-full"
                        /></label>
                    </template>
                </template>
            </div>
            <div class="setup-details">
                <p v-if="configuring && hasReady">{{ t('setup_reset') }}</p>
                <p v-if="!configuring && !recover" class="font-bold">
                    {{
                        gameType === 'chain'
                            ? gameLabel
                            : t('setup_time', {
                                  count: rounds,
                                  seconds: duration,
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
                <p
                    v-if="!configuring && !recover && valid"
                    class="text-sm setup-estimate"
                >
                    {{
                        t('estimated_minutes', {
                            count:
                                gameType === 'confession'
                                    ? Math.ceil(
                                          (30 +
                                              connectedPlayers *
                                                  (duration + 4)) /
                                              60,
                                      )
                                    : gameType === 'social' ||
                                        gameType === 'connection'
                                      ? Math.ceil(
                                            (rounds *
                                                (duration +
                                                    (gameType === 'connection'
                                                        ? 8
                                                        : 6))) /
                                                60,
                                        )
                                      : gameType === 'affinity'
                                        ? Math.ceil(
                                              (rounds *
                                                  connectedPlayers *
                                                  (2 * duration + 6)) /
                                                  60,
                                          )
                                        : gameType === 'impostor'
                                          ? Math.ceil(
                                                (rounds *
                                                    (8 * connectedPlayers +
                                                        duration +
                                                        6)) /
                                                    60,
                                            )
                                          : gameType === 'chain'
                                            ? Math.ceil(
                                                  (rounds * duration +
                                                      connectedPlayers * 8) /
                                                      60,
                                              )
                                            : gameType === 'tribunal'
                                              ? Math.ceil(
                                                    (rounds *
                                                        connectedPlayers *
                                                        (41 + 2 * duration)) /
                                                        60,
                                                )
                                              : Math.ceil(
                                                    (rounds *
                                                        (gameType === 'drawing'
                                                            ? connectedPlayers
                                                            : 1) *
                                                        (duration +
                                                            (gameType ===
                                                            'bluff'
                                                                ? (connectedPlayers +
                                                                      1) *
                                                                      3 +
                                                                  33
                                                                : gameType ===
                                                                    'phrase'
                                                                  ? connectedPlayers *
                                                                        12 +
                                                                    33
                                                                  : gameType ===
                                                                      'drawing'
                                                                    ? 18
                                                                    : gameType ===
                                                                        'mini_games'
                                                                      ? 34
                                                                      : 3))) /
                                                        60,
                                                ),
                        })
                    }}
                </p>
                <p
                    v-if="!recover && valid && gameType === 'drawing'"
                    class="text-sm"
                >
                    {{
                        t('drawing_setup_count', {
                            count: connectedPlayers * rounds,
                            players: connectedPlayers,
                            tours: rounds,
                        })
                    }}
                </p>
                <label
                    v-if="
                        (configuring || recover) &&
                        gameType !== 'mini_games' &&
                        gameType !== 'chain' &&
                        gameType !== 'confession' &&
                        gameType !== 'connection'
                    "
                    class="flex gap-3 text-sm"
                    ><input v-model="repeats" type="checkbox" />{{
                        t('allow_repeats')
                    }}</label
                >
                <label
                    v-if="configuring && connectedPlayers > 1"
                    class="flex gap-3 text-sm"
                    ><input v-model="bonuses" type="checkbox" />{{
                        t('bonus_enable')
                    }}</label
                >
                <p v-if="gameType === 'tribunal'" class="text-sm">
                    {{
                        t('tribunal_setup_count', {
                            count: connectedPlayers * rounds,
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
                                  : gameType === 'blind_test' &&
                                      (distinctSongs ?? 0) < 8
                                    ? 'blind_catalogue_small'
                                    : 'contents_exhausted',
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
        <p v-if="error" role="alert">
            {{ error }}
            <Button type="button" variant="outline" @click="load">{{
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
                    loading ||
                    !!error ||
                    (gameType === 'mini_games' && !activeTrials.length)
                "
                >{{ t('setup_apply') }}</Button
            >
        </div>
        <slot v-if="!recover && !configuring" name="readiness" />
        <Button
            v-if="!configuring"
            type="submit"
            class="setup-launch"
            :disabled="busy || loading || !valid || (!recover && !canStart)"
            >{{ t(recover ? 'recover_game' : labels.start) }}</Button
        >
        <Drawer
            v-model:open="choosingGame"
            :swipe-direction="desktop ? 'right' : 'down'"
        >
            <DrawerContent
                v-if="choosingGame"
                class="game-drawer setup-game-drawer"
            >
                <DrawerTitle>{{ t('game_type') }}</DrawerTitle>
                <DrawerDescription>{{
                    t('game_list', {
                        count: playableGames.length,
                        total: games.length,
                    })
                }}</DrawerDescription>
                <div class="setup-game-grid">
                    <Button
                        v-for="game in orderedGames"
                        :key="game.type"
                        :data-theme-game="game.type"
                        type="button"
                        variant="outline"
                        :disabled="connectedPlayers < minimum(game.type)"
                        :data-game-option="
                            connectedPlayers >= minimum(game.type)
                                ? game.type
                                : undefined
                        "
                        :aria-pressed="gameType === game.type"
                        @click="choose(game.type)"
                    >
                        <component :is="game.icon" aria-hidden="true" />
                        {{ t(game.label)
                        }}<small v-if="connectedPlayers < minimum(game.type)">{{
                            t('min_players', { count: minimum(game.type) })
                        }}</small>
                        <Check
                            v-if="gameType === game.type"
                            class="setup-game-check"
                            aria-hidden="true"
                        />
                    </Button>
                </div>
                <DrawerClose as-child
                    ><Button type="button">{{
                        ui.t('close')
                    }}</Button></DrawerClose
                >
            </DrawerContent>
        </Drawer>
        <Drawer
            v-model:open="choosingPacks"
            :swipe-direction="desktop ? 'right' : 'down'"
        >
            <DrawerContent
                v-if="choosingPacks"
                class="game-drawer setup-pack-drawer"
            >
                <DrawerTitle>{{
                    t(gameType === 'mini_games' ? 'mini_trials' : 'packs_label')
                }}</DrawerTitle>
                <DrawerDescription>{{
                    t(
                        gameType === 'mini_games'
                            ? 'mini_trials_hint'
                            : 'packs_hint',
                    )
                }}</DrawerDescription>
                <div v-if="gameType === 'mini_games'" class="mini-trial-list">
                    <label v-for="trial in playableTrials" :key="trial.id">
                        <input
                            v-model="selectedTrials"
                            type="checkbox"
                            :value="trial.id"
                            :data-mini-trial="trial.id"
                        />
                        <component :is="trial.icon" aria-hidden="true" />
                        <span>{{ t(trial.label) }}</span>
                    </label>
                </div>
                <PagedList v-else :items="packs" :row-height="60">
                    <template #default="{ item: pack }">
                        <label
                            class="flex items-center gap-3 rounded-xl bg-accent/30 px-4 py-3"
                        >
                            <input
                                v-model="selected"
                                type="checkbox"
                                :value="pack.id"
                                :disabled="
                                    !selected.includes(pack.id) &&
                                    selected.length >= 3
                                "
                            />
                            <span class="text-summary">{{ pack.name }}</span>
                            <TextReader :text="pack.name" />
                        </label>
                    </template>
                </PagedList>
                <p
                    v-if="
                        gameType !== 'mini_games' && !loading && !packs.length
                    "
                >
                    {{ t('no_packs') }}
                </p>
                <DrawerClose as-child
                    ><Button>{{ ui.t('close') }}</Button></DrawerClose
                >
            </DrawerContent>
        </Drawer>
    </form>
</template>
