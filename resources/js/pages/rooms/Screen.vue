<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { initialHomePath } from '@/lib/home-mode';
import PaperTheatre from '@/components/PaperTheatre.vue';
import GameSpotlight from '@/components/GameSpotlight.vue';
import { gameName } from '@/lib/setup';
import StudioStage from '@/components/StudioStage.vue';
import MemoryStage from '@/components/MemoryStage.vue';
import PartyShow from '@/components/PartyShow.vue';
import PartyProgress from '@/components/PartyProgress.vue';
import { usePreferredReducedMotion, useDocumentVisibility } from '@vueuse/core';
import { computed, provide, ref, shallowRef, watch } from 'vue';
import ScreenSound from '@/components/ScreenSound.vue';
import BonusLaunch from '@/components/BonusLaunch.vue';
import { soundSettings } from '@/lib/soundscape';
import { Head } from '@inertiajs/vue3';
import { Button } from '@/components/ui/button';
import PlayerDock from '@/components/PlayerDock.vue';
import RoomNotice from '@/components/RoomNotice.vue';
import GamePlay from '@/components/GamePlay.vue';
import ViewportShell from '@/components/ViewportShell.vue';
import { useRoom } from '@/composables/useRoom';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    serverTime: number;
    joinUrl: string;
    manualUrl: string;
}>();
const requested = ref(
    initialHomePath(window.innerWidth, window.innerHeight) === '/host',
);
const theatre = ref(false);
const unavailable = ref(false);
function toggle(value: boolean, failed = false) {
    requested.value = value;
    theatre.value = false;
    unavailable.value = failed;
}
const mixer = ref<InstanceType<typeof ScreenSound>>();
const dock = ref<InstanceType<typeof PlayerDock>>();
const soundEnabled = ref(false);
const soundVolume = ref(0.6);
const media = ref<HTMLAudioElement>();
const audioBlocked = ref(false);
provide(soundSettings, {
    enabled: soundEnabled,
    volume: soundVolume,
    media,
    blocked: audioBlocked,
});
const {
    room: liveRoom,
    game: liveGame,
    seconds,
    serverNow,
    closed,
    error,
    connected,
} = useRoom(
    props.room.code,
    {
        room: props.room,
        me: null,
        game: props.game,
        serverTime: props.serverTime,
    },
    false,
    () => soundEnabled.value && !audioBlocked.value && soundVolume.value > 0,
);
// Hold only the outgoing picture. Audio and the server clock stay live.
const motion = usePreferredReducedMotion();
const visibility = useDocumentVisibility();
const picture = computed(() => ({
    room: liveRoom.value,
    game: liveGame.value,
}));
const outgoing = shallowRef<typeof picture.value>();
const scene = computed(() => outgoing.value ?? picture.value);
const shutters = ref(false);
let finishedPanels = 0;
function panelFinished() {
    if (++finishedPanels < 2) return;
    finishedPanels = 0;
    if (outgoing.value) outgoing.value = undefined;
    else shutters.value = false;
}
function scenery({ room, game }: typeof picture.value) {
    if (room?.party?.duel) return 'duel';
    if (game?.phase === 'results' || room?.party?.phase === 'awards')
        return 'podium';
    return game?.type ?? room?.party?.phase ?? 'lobby';
}
const canChange = computed(
    () =>
        theatre.value &&
        connected.value &&
        !closed.value &&
        visibility.value === 'visible' &&
        motion.value !== 'reduce',
);
watch(
    [() => scenery(picture.value), canChange],
    ([next, enabled], [old, wasEnabled], cleanup) => {
        // The media-query event can arrive one frame after a snapshot.
        if (
            !enabled ||
            !wasEnabled ||
            next === old ||
            shutters.value ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            outgoing.value = undefined;
            shutters.value = false;
            return;
        }
        outgoing.value = lastPicture;
        shutters.value = true;
        finishedPanels = 0;
        // Never leave the screen covered if CSS animations are cancelled.
        const timeout = setTimeout(() => {
            outgoing.value = undefined;
            shutters.value = false;
        }, 1500);
        cleanup(() => clearTimeout(timeout));
    },
);
let lastPicture = picture.value;
watch(picture, (value) => (lastPicture = value), { flush: 'post' });
const { t } = useTranslations('rooms');
const party = computed(() => scene.value.room?.party);
const players = computed(
    () =>
        scene.value.room?.players.filter((p) => p.status === 'connected') ?? [],
);
const guests = computed(() =>
    players.value.filter((p) => p.id !== scene.value.room?.chiefId),
);
const waiting = computed(() => guests.value.filter((p) => !p.ready).length);
const offline = computed(() => !closed.value && !connected.value);
const full = computed(
    () =>
        !!scene.value.room &&
        scene.value.room.occupied >= scene.value.room.capacity,
);
const inviting = computed(
    () => !closed.value && !scene.value.room?.entryLocked && !full.value,
);
</script>
<template>
    <Head :title="t('title')" />
    <ViewportShell
        class="display-screen"
        :data-disconnected="offline || undefined"
        :data-check-sound="
            (!scene.game &&
                scene.room?.gameSetup?.type === 'blind_test' &&
                (!soundEnabled || audioBlocked || !soundVolume)) ||
            undefined
        "
        :data-lobby="(!scene.game && !party) || undefined"
        :class="{ 'no-invitation': !inviting, paper: theatre && !closed }"
        display-only
    >
        <template #backdrop>
            <PaperTheatre
                v-if="requested && scene.room && !closed"
                :room="scene.room"
                :seconds="seconds"
                :game="scene.game"
                :connected="connected"
                @ready="theatre = true"
                @failed="toggle(false, true)"
            />
        </template>
        <div
            v-if="shutters"
            class="studio-shutters"
            :class="{ opening: !outgoing }"
            aria-hidden="true"
        >
            <div @animationend.self="panelFinished" />
            <div @animationend.self="panelFinished" />
        </div>
        <RoomNotice :message="error || (offline ? t('screen_offline') : '')" />
        <MemoryStage
            v-if="liveRoom && !closed"
            :room="liveRoom"
            :game="liveGame"
            :server-now="serverNow"
        />
        <StudioStage
            v-if="scene.room && !closed"
            :game="scene.game"
            :room="scene.room"
            :connected="connected"
        />
        <BonusLaunch
            screen
            :theatre="theatre"
            :game="liveGame"
            :room="liveRoom"
            :server-now="serverNow"
            :connected="connected"
            :closed="closed"
        />
        <template #header
            ><span
                v-if="scene.game || party || !inviting"
                class="screen-session"
                ><span class="font-bold text-primary">{{
                    scene.room?.code
                }}</span
                ><img
                    v-if="scene.room && inviting"
                    data-testid="screen-header-qr"
                    :src="`/rooms/${scene.room.code}/qr`"
                    :alt="t('qr_alt')" /></span
            ><PartyProgress
                v-if="scene.room && party?.phase === 'playing'"
                :party="party"
                :players="scene.room.players"
            />
            <small v-else-if="!scene.game || scene.room?.pointTarget != null">{{
                scene.room?.pointTarget === null
                    ? t('nonstop')
                    : t('point_target', { count: scene.room?.pointTarget ?? 0 })
            }}</small
            ><button
                v-if="!closed"
                v-button-shape
                class="paper-toggle"
                type="button"
                :aria-pressed="requested"
                :aria-label="t('paper')"
                :title="t('paper')"
                @click="toggle(!requested)"
            >
                <span :class="{ selected: !requested }">{{
                    t('screen_flat')
                }}</span>
                <span :class="{ selected: requested }">{{
                    t('paper_button')
                }}</span>
            </button>
            <small v-if="unavailable" class="paper-error" role="status">{{
                t('paper_error')
            }}</small>
            <ScreenSound
                ref="mixer"
                v-model:enabled="soundEnabled"
                v-model:volume="soundVolume"
                :closing="!!outgoing"
                :theatre="theatre"
                :room="liveRoom"
                :game="liveGame"
                :closed="closed"
                :server-now="serverNow"
                :connected="connected"
                @act="dock?.presenter($event)"
            />
            <aside
                v-if="scene.room && inviting && !scene.game && !party"
                class="screen-join"
                data-testid="screen-join"
            >
                <img :src="`/rooms/${scene.room.code}/qr`" :alt="t('qr_alt')" />
                <div v-if="!scene.game" class="screen-join-address">
                    <p class="screen-code">{{ scene.room.code }}</p>
                    <p class="screen-manual-label">{{ t('manual') }}</p>
                    <p class="screen-manual-url">{{ manualUrl }}</p>
                </div>
            </aside>
        </template>
        <div v-if="closed" class="game-panel justify-center text-center">
            <h1 class="text-4xl">{{ t('closed') }}</h1>
            <div class="mt-6 flex justify-center gap-4">
                <Button as="a" href="/host">{{ t('screen_new') }}</Button
                ><Button as="a" variant="secondary" href="/guide">{{
                    t('screen_guide')
                }}</Button>
            </div>
        </div>
        <template v-else>
            <div class="phone-scene max-w-none" data-testid="screen-content">
                <PartyShow
                    v-if="party && scene.room && party.phase !== 'playing'"
                    :room="scene.room"
                    :party="party"
                    :server-now="serverNow"
                />
                <section v-else-if="!scene.game" class="screen-lobby">
                    <div
                        v-if="scene.room && (players.length || !inviting)"
                        data-testid="screen-preparation"
                        class="screen-preparation"
                    >
                        <GameSpotlight
                            v-if="scene.room.gameSetup"
                            :type="scene.room.gameSetup.type"
                            :data-theme-game="scene.room.gameSetup.type"
                        />
                        <p class="font-bold text-primary">
                            {{
                                !inviting
                                    ? t(full ? 'setup_full' : 'setup_closed')
                                    : t('setup_title')
                            }}
                        </p>
                        <h1>
                            {{
                                scene.room.gameSetup
                                    ? t(gameName(scene.room.gameSetup.type))
                                    : t('waiting_chief')
                            }}
                        </h1>
                        <p
                            v-if="
                                scene.room.gameSetup &&
                                scene.room.gameSetup.type !== 'chain'
                            "
                        >
                            {{
                                t('setup_time', {
                                    count: scene.room.gameSetup.rounds,
                                    seconds: scene.room.gameSetup.duration,
                                })
                            }}
                        </p>
                        <p v-if="guests.length" role="status">
                            {{
                                t(
                                    waiting === 0
                                        ? 'screen_ready'
                                        : waiting === 1
                                          ? 'screen_last'
                                          : 'screen_wait',
                                    { count: waiting },
                                )
                            }}
                        </p>
                    </div>
                    <div v-else>
                        <p class="mb-4 font-bold text-primary">
                            {{ t('screen_intro') }}
                        </p>
                        <h1>{{ t('screen_title') }}</h1>
                        <p class="my-4 text-lg text-muted-foreground">
                            {{ t('screen_invite') }}
                        </p>
                        <Button
                            as="a"
                            size="sm"
                            variant="ghost"
                            href="/join"
                            data-testid="join-room"
                            >{{ t('screen_switch') }}</Button
                        >
                    </div>
                </section>
                <GamePlay
                    v-else-if="scene.game && scene.room"
                    :game="scene.game"
                    :room="scene.room"
                    :seconds="seconds"
                    :server-now="serverNow"
                    :connected="connected"
                />
            </div>
        </template>
        <template #footer
            ><PlayerDock
                v-if="scene.room && !closed"
                ref="dock"
                :connected="connected"
                :room="scene.room"
                :game="scene.game"
                :server-now="serverNow"
                @pop="(pan, trait, kind) => mixer?.pop(pan, trait, kind)"
        /></template>
    </ViewportShell>
</template>
<style src="../../../css/theatre.css"></style>
<style src="../../../css/game-stage.css"></style>
