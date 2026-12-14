<script setup lang="ts">
import RoomWaiting from '@/components/RoomWaiting.vue';
import RoomCommands from '@/components/RoomCommands.vue';
import RoomCodeForm from '@/components/RoomCodeForm.vue';
import PlayerProfileForm from '@/components/PlayerProfileForm.vue';
import { useSetupSave } from '@/composables/useSetupSave';
import { Head, Link } from '@inertiajs/vue3';
import { provide, computed, onMounted, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import BonusLaunch from '@/components/BonusLaunch.vue';
import { showPocket } from '@/lib/bonuses';
import BonusPocket from '@/components/BonusPocket.vue';
import BonusReception from '@/components/BonusReception.vue';
import PlummoRemote from '@/components/PlummoRemote.vue';
import ChatComposer from '@/components/ChatComposer.vue';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import PartyLauncher from '@/components/PartyLauncher.vue';
import PartyShow from '@/components/PartyShow.vue';
import PartyMission from '@/components/PartyMission.vue';
import PartyProgress from '@/components/PartyProgress.vue';
import MemoryControls from '@/components/MemoryControls.vue';
import { postParty } from '@/lib/party';
import { X, RotateCcw, FerrisWheel, Star, Pause } from '@lucide/vue';
import GamePlay from '@/components/GamePlay.vue';
import GameSetup from '@/components/GameSetup.vue';
import GameReadiness from '@/components/GameReadiness.vue';
import GameRules from '@/components/GameRules.vue';
import SessionSettings from '@/components/SessionSettings.vue';
import RoomRanking from '@/components/RoomRanking.vue';
import ViewportShell from '@/components/ViewportShell.vue';
import GameControls from '@/components/GameControls.vue';
import RoomNotice from '@/components/RoomNotice.vue';
import PhonePointsFeedback from '@/components/PhonePointsFeedback.vue';
import { useRoom } from '@/composables/useRoom';
import { useTranslations } from '@/composables/useTranslations';
import type { Catalog, Player, DrawingSender } from '@/types/rooms';
const props = defineProps<{
    code: string | null;
    me: Player | null;
    catalog: Catalog;
}>();
const { t } = useTranslations('rooms');
const {
    room,
    me,
    game,
    seconds,
    serverNow,
    canChat,
    error,
    closed,
    busy,
    connected,
    request,
} = useRoom(props.code, undefined, true);
const partyText = useTranslations('party');
const party = computed(() => room.value?.party);
const interlude = computed(
    () => party.value && party.value.phase !== 'playing',
);
function sendParty(action: string, data: Record<string, unknown> = {}) {
    return request('party', 'POST', {
        id: party.value?.id ?? null,
        game_id: game.value?.id ?? null,
        action,
        ...data,
    });
}
provide(postParty, sendParty);

function answer(choice: number) {
    if (!game.value || busy.value || !connected.value) return;
    return request('answer', 'POST', {
        choice,
        game_id: game.value.id,
        round: game.value.round.number,
    });
}
const gameActions = {
    sendBluff: (action, values) => request('bluff/' + action, 'POST', values),
    sendTribunal: (action, values) =>
        request('tribunal/' + action, 'POST', values),
    sendChain: (_action, values) => request('chain', 'POST', values),
    sendMini: (_action, values) => request('mini-write', 'POST', values),
    sendPhrase: (action, values) =>
        request('phrases/' + action, 'POST', values),
    sendDrawing: (action, values) =>
        request('drawing/' + action, 'POST', values),
} satisfies Record<string, DrawingSender>;

const pocket = ref<InstanceType<typeof BonusPocket>>();
const editing = ref(false);
const returning = ref(!!props.me);
const view = ref('play');
const chatOpen = ref(false);
const chatDraft = ref('');
async function sendChat(values: Record<string, unknown>) {
    const sent = await request('chat', 'POST', values);
    if (sent && chatDraft.value === values.message) chatDraft.value = '';
    return sent;
}
const ui = useTranslations('interface');
const chief = computed(
    () =>
        me.value?.status === 'connected' && room.value?.chiefId === me.value.id,
);
const { setupPending, setupFailed, changeSetup, retrySetup } = useSetupSave(
    computed(() => chief.value && !game.value && !party.value && !closed.value),
    busy,
    (settings) => request('game-setup', 'POST', settings, false, true),
);
const connectedPlayers = computed(
    () =>
        room.value?.players.filter((player) => player.status === 'connected') ??
        [],
);
const guests = computed(() =>
    connectedPlayers.value.filter(
        (player) => player.id !== room.value?.chiefId,
    ),
);
const allReady = computed(
    () =>
        !!room.value?.gameSetup &&
        !setupPending.value &&
        connectedPlayers.value.length > 0 &&
        guests.value.every((player) => player.ready),
);
const hasReady = computed(() => guests.value.some((player) => player.ready));
const targetReached = computed(
    () =>
        room.value?.pointTarget != null &&
        (room.value.ranking[0]?.score ?? 0) >= room.value.pointTarget,
);
const lobby = computed(
    () =>
        !game.value &&
        !party.value &&
        me.value?.status === 'connected' &&
        !editing.value &&
        view.value === 'play' &&
        !closed.value &&
        !returning.value &&
        !targetReached.value,
);
const showHud = computed(
    () =>
        lobby.value ||
        (!!game.value && !editing.value && view.value === 'play'),
);
function cancelGame(id: number, close: () => void) {
    if (!window.confirm(t('confirm_cancel_game'))) return;
    close();
    void request('game/cancel', 'POST', { game_id: id });
}
const changed = ref(false);
watch(
    [() => room.value?.setupRevision, () => me.value?.ready],
    ([next], [last, wasReady]) => {
        if (!next || game.value) changed.value = false;
        else if (last !== next && wasReady) changed.value = true;
    },
);
watch(
    () => me.value?.ready,
    (ready) => {
        if (ready) changed.value = false;
    },
);
watch(
    () => party.value?.phase,
    (phase) => {
        if (phase) view.value = 'play';
    },
);
function confirmReady(ready: boolean) {
    if (!setupPending.value)
        void request('ready', 'POST', {
            ready,
            revision: room.value?.setupRevision,
        });
}
function replaceBonus(itemId: string, replaceId: string | null) {
    if (!game.value) return;
    void request('bonuses/replace', 'POST', {
        game_id: game.value.id,
        round: game.value.round.number,
        item_id: itemId,
        replace_id: replaceId,
    });
}
async function submit(profile: Pick<Player, 'name' | 'color' | 'accessories'>) {
    if (
        await request(
            editing.value ? 'me' : 'players',
            editing.value ? 'PATCH' : 'POST',
            profile,
        )
    )
        editing.value = false;
}
onMounted(async () => {
    if (props.me) {
        await request('return');
        returning.value = false;
    }
});
watch(
    [
        () => game.value?.id,
        () => game.value?.phase,
        () => game.value?.round.number,
    ],
    () => {
        chatOpen.value = false;
        if (game.value && !['paused', 'results'].includes(game.value.phase))
            view.value = 'play';
    },
);
watch(
    () => room.value?.chatEnabled,
    (enabled) => {
        if (enabled === false) chatOpen.value = false;
    },
);
watch(chief, (value) => {
    if (!value && view.value === 'settings') view.value = 'play';
});
</script>
<template>
    <Head :title="t('join_title')" />
    <ViewportShell
        class="mobile-controller"
        :class="{
            'controller-lobby': lobby,
            'controller-active':
                lobby ||
                (!!me && (!!game || !!party) && !editing && view === 'play'),
            'chat-open': chatOpen && !!me && !closed && !editing,
        }"
    >
        <RoomNotice :message="error" />
        <section v-if="closed" class="game-panel justify-center text-center">
            <h1>{{ t('closed') }}</h1>
            <Link href="/join">{{ t('back') }}</Link>
        </section>
        <div v-else class="phone-scene">
            <RoomCodeForm v-if="!code" />
            <p v-else-if="returning" role="status">{{ t('loading') }}</p>
            <PlayerProfileForm
                v-else-if="!me || editing"
                :code="code"
                :initial="me ?? props.me"
                :catalog="catalog"
                :editing="editing"
                :busy="busy"
                @submit="submit"
                @cancel="editing = false"
            />
            <template v-else>
                <div v-if="lobby" class="lobby-signal">
                    {{ t('lobby_label') }} · {{ code?.split('').join(' ') }}
                </div>
                <div
                    class="controller-dock"
                    :class="{
                        'results-dock':
                            game?.phase === 'results' && view === 'play',
                    }"
                >
                    <div class="phone-status">
                        <span class="text-summary player-label"
                            ><span>{{ me.name }}</span
                            ><span v-if="me.score || room?.ranking[0]?.score"
                                >{{ me.score }} {{ t('score') }}</span
                            ></span
                        ><span class="text-primary">{{ code }}</span>
                        <PartyProgress
                            v-if="room && party?.phase === 'playing'"
                            :party="party"
                            :players="room.players"
                            :me="me"
                        />
                        <PartyMission
                            v-if="
                                party?.phase === 'playing' &&
                                party.missions &&
                                me.status === 'connected' &&
                                party.scores[me.id] !== undefined
                            "
                            :key="party.id"
                            :party="party"
                            :player-id="me.id"
                            :busy="busy"
                        />
                        <GameControls
                            v-if="me.status !== 'left'"
                            :key="showHud ? 'hud' : view"
                            v-slot="{ close }"
                            v-model="view"
                            :session="chief && !game && !party"
                            :chat="canChat"
                            :chat-enabled="room?.chatEnabled"
                            :can-pass="
                                !!game &&
                                (game.type === 'social' ||
                                    game.type === 'affinity' ||
                                    game.type === 'impostor') &&
                                !!game.me?.canVote &&
                                connected &&
                                !busy
                            "
                            :compact="showHud"
                            @pass="answer(8)"
                            @chat="chatOpen = true"
                        >
                            <MemoryControls
                                v-if="
                                    room &&
                                    view === 'play' &&
                                    (!game ||
                                        game.phase === 'results' ||
                                        game.phase === 'paused')
                                "
                                :room="room"
                                :game="game"
                                :me="me"
                                :server-now="serverNow"
                            />
                            <Button
                                v-if="pocket?.canShowInfo"
                                variant="outline"
                                data-pocket-guide
                                @click="
                                    close();
                                    pocket?.showInfo();
                                "
                                >{{ t('bonus_pocket') }}</Button
                            >
                            <GameRules
                                v-if="game && !interlude"
                                :type="game.type"
                                :trials="
                                    game.type === 'mini_games'
                                        ? game.settings.trials
                                        : undefined
                                "
                                @closed="close"
                            />
                            <Button
                                v-if="
                                    chief &&
                                    game &&
                                    !['paused', 'results'].includes(game.phase)
                                "
                                class="game-pause"
                                variant="outline"
                                :disabled="busy"
                                @click="
                                    close();
                                    request('game/pause');
                                "
                                ><Pause />{{ t('pause_game') }}</Button
                            >
                            <Button
                                v-if="
                                    chief &&
                                    game &&
                                    game.phase !== 'results' &&
                                    !interlude
                                "
                                variant="outline"
                                :disabled="busy"
                                data-cancel-game
                                @click="cancelGame(game.id, close)"
                                ><X />{{ t('cancel_game') }}</Button
                            >
                        </GameControls>
                    </div>
                    <div
                        v-if="
                            game &&
                            !editing &&
                            view === 'play' &&
                            showPocket(game)
                        "
                        class="controller-inventory"
                    >
                        <BonusPocket
                            v-if="game.bonuses"
                            ref="pocket"
                            :key="
                                [game.id, game.round.number, game.phase].join(
                                    ':',
                                )
                            "
                            :bonuses="game.bonuses"
                            :busy="busy"
                            :connected="connected"
                            @replace="replaceBonus"
                            @launch="
                                request('bonuses', 'POST', {
                                    game_id: game.id,
                                    round: game.round.number,
                                    item_id: $event,
                                })
                            "
                        />
                    </div>
                </div>
                <p v-if="me.status === 'left'" role="status">{{ t('left') }}</p>
                <Button
                    v-if="me.status === 'left'"
                    :disabled="busy"
                    @click="request('return')"
                    >{{ t('return') }}</Button
                >
                <template v-else>
                    <div v-show="view === 'play'" class="phone-scene">
                        <PartyShow
                            v-if="room && party && interlude"
                            :room="room"
                            :party="party"
                            :me="me"
                            :busy="busy"
                            :server-now="serverNow"
                        />
                        <template v-else>
                            <GameSetup
                                v-if="
                                    chief &&
                                    code &&
                                    (!game || game.exhausted) &&
                                    (game?.exhausted || !targetReached)
                                "
                                :key="game?.id ?? 0"
                                :code="code"
                                :audio-ready="room?.audioReady"
                                :busy="busy || setupPending"
                                :can-start="allReady"
                                :initial-setup="room?.gameSetup"
                                :has-ready="hasReady"
                                :recover="game?.exhausted"
                                :initial-packs="game?.settings.packs"
                                :initial-type="game?.type"
                                :player-count="connectedPlayers.length"
                                @change="changeSetup"
                                @start="
                                    request(
                                        game?.exhausted
                                            ? 'game-recovery'
                                            : 'games',
                                        'POST',
                                        $event,
                                    )
                                "
                            >
                                <template #modes
                                    ><PartyLauncher
                                        v-if="room && !game && !party"
                                        :room="room"
                                        :busy="busy || setupPending"
                                /></template>
                                <template #readiness>
                                    <GameReadiness
                                        v-if="room"
                                        :players="room.players"
                                        :chief-id="room.chiefId"
                                        :me="me"
                                        :revision="room.setupRevision"
                                        :disabled="
                                            busy ||
                                            setupPending ||
                                            !room.gameSetup
                                        "
                                        @ready="confirmReady"
                                    />
                                    <Button
                                        v-if="setupFailed"
                                        type="button"
                                        variant="outline"
                                        @click="retrySetup"
                                        >{{ t('retry') }}</Button
                                    >
                                </template>
                            </GameSetup>
                            <GamePlay
                                v-if="game && room && !game.exhausted"
                                :game="game"
                                :room="room"
                                :seconds="seconds"
                                :server-now="serverNow"
                                :chief="chief"
                                :busy="busy"
                                phone
                                :connected="connected"
                                v-bind="gameActions"
                                @answer="answer"
                                @control="request('game/' + $event)"
                            />
                            <p
                                v-if="
                                    !chief &&
                                    !party &&
                                    game?.phase === 'results' &&
                                    !game.targetReached
                                "
                                class="text-center font-bold"
                                role="status"
                            >
                                {{
                                    t('next_host', {
                                        name:
                                            connectedPlayers.find(
                                                (player) =>
                                                    player.id === room?.chiefId,
                                            )?.name ?? t('chief'),
                                    })
                                }}
                            </p>
                            <div
                                v-if="
                                    chief &&
                                    !party &&
                                    game?.phase === 'results' &&
                                    !game.targetReached
                                "
                                class="party-result-actions"
                            >
                                <Button
                                    variant="outline"
                                    data-testid="party-replay"
                                    :disabled="busy"
                                    @click="sendParty('replay')"
                                    ><RotateCcw />{{
                                        partyText.t('replay')
                                    }}</Button
                                >
                                <Button
                                    variant="outline"
                                    data-testid="party-spin"
                                    :disabled="busy"
                                    @click="sendParty('spin')"
                                    ><FerrisWheel />{{
                                        partyText.t('spin')
                                    }}</Button
                                >
                            </div>
                            <RoomWaiting
                                v-if="
                                    room &&
                                    (!game || me.status === 'waiting') &&
                                    (!chief || targetReached)
                                "
                                :room="room"
                                :me="me"
                                :game="game"
                                :chief="chief"
                                :busy="busy"
                                :connected="connected"
                                :changed="changed"
                                @ready="confirmReady"
                            />
                            <PartyLauncher
                                v-if="
                                    chief &&
                                    !game &&
                                    room &&
                                    !party &&
                                    targetReached
                                "
                                :room="room"
                                :busy="busy || setupPending"
                            />
                        </template>
                    </div>
                    <SessionSettings
                        v-if="
                            view === 'settings' &&
                            chief &&
                            room &&
                            !game &&
                            !party
                        "
                        :room="room"
                        :busy="busy"
                        @save="request('session', 'PATCH', $event)"
                    />
                    <RoomRanking
                        v-if="view === 'ranking' && room"
                        :room="room"
                    />
                    <RoomCommands
                        v-if="view === 'more' && room"
                        :room="room"
                        :me-id="me.id"
                        :chief="chief"
                        :busy="busy"
                        :game="game"
                        @edit="editing = true"
                        @transfer="
                            request('chief', 'POST', { playerId: $event })
                        "
                        @remove="request('players/' + $event, 'DELETE')"
                        @moderate="request('moderation', 'PATCH', $event)"
                        @leave="request('leave')"
                        @close="request('', 'DELETE', { confirm: true })"
                    />
                </template>
            </template>
        </div>
        <Drawer
            v-if="me && !closed && !editing && me.status !== 'left'"
            v-model:open="chatOpen"
            :modal="false"
        >
            <DrawerContent
                v-if="chatOpen"
                inline
                class="game-drawer chat-drawer"
                :initial-focus="false"
                @interact-outside.prevent
            >
                <div class="chat-drawer-heading">
                    <DrawerTitle>{{ t('chat_label') }}</DrawerTitle>
                    <DrawerClose as-child
                        ><Button
                            size="icon"
                            variant="outline"
                            :aria-label="ui.t('close')"
                            ><X /></Button
                    ></DrawerClose>
                </div>
                <DrawerDescription class="sr-only">{{
                    t('chat_drawer_hint')
                }}</DrawerDescription>
                <ChatComposer
                    v-model="chatDraft"
                    :me="me"
                    :game="game"
                    :server-now="serverNow"
                    :busy="busy"
                    :connected="connected"
                    :can-chat="canChat"
                    :send="sendChat"
                />
            </DrawerContent>
        </Drawer>
        <template v-if="me && showHud" #footer>
            <div class="phone-bonus-footer">
                <PlummoRemote
                    :room="room"
                    :game="game"
                    :me="me"
                    :connected="connected"
                    :busy="busy"
                    :can-chat="canChat"
                    :server-now="serverNow"
                    :send="(values) => request('chat', 'POST', values)"
                />
                <span class="controller-name truncate">{{ me.name }}</span>
                <div v-if="game" class="phone-feedback">
                    <BonusLaunch
                        v-if="me"
                        :player-id="me.id"
                        :game="game"
                        :room="room"
                        :server-now="serverNow"
                        :connected="connected"
                        :closed="closed"
                    />
                    <PhonePointsFeedback
                        v-if="
                            game.type !== 'drawing' &&
                            game.type !== 'connection'
                        "
                        :game="game"
                        :connected="connected"
                    />
                    <BonusReception
                        :game="game"
                        :server-now="serverNow"
                        :connected="connected"
                        :recipient-id="me.id"
                        phone
                    />
                </div>
                <strong
                    class="controller-score"
                    :aria-label="me.score + ' ' + t('score')"
                    ><Star aria-hidden="true" :size="22" />{{
                        me.score
                    }}</strong
                >
            </div>
        </template>
    </ViewportShell>
</template>

<style scoped>
@media (max-width: 599px) and (min-height: 451px) {
    .controller-active:has(.controller-inventory .bonus-pocket)
        .phone-status:has(.progress-label, .memory-control) {
        min-height: 40px;
    }
}
.party-result-actions {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    gap: 8px;
}
.party-result-actions [data-slot='button'] {
    --control-padding: 6px;
    font-size: 15px;
}
@media (max-height: 500px) {
    .phone-scene:has(> .party-result-actions) {
        overflow-y: auto;
    }
    .phone-scene:has(> .party-result-actions) > .game-results-scene {
        min-height: 320px;
    }
}
</style>
