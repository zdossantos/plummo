<script setup lang="ts">
import PaperTheatre from '@/components/PaperTheatre.vue';
import GameSpotlight from '@/components/GameSpotlight.vue';
import { gameName } from '@/lib/setup';
import StudioStage from '@/components/StudioStage.vue';
import MemoryStage from '@/components/MemoryStage.vue';
import PartyShow from '@/components/PartyShow.vue';
import PartyProgress from '@/components/PartyProgress.vue';
import { computed, provide, ref } from 'vue';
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
const requested = ref(false);
const theatre = ref(false);
const unavailable = ref(false);
function toggle(value: boolean, failed = false) {
    requested.value = value;
    theatre.value = false;
    unavailable.value = failed;
}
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
const { room, game, seconds, serverNow, closed, error, connected } = useRoom(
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
const { t } = useTranslations('rooms');
const party = computed(() => room.value?.party);
const players = computed(
    () => room.value?.players.filter((p) => p.status === 'connected') ?? [],
);
const guests = computed(() =>
    players.value.filter((p) => p.id !== room.value?.chiefId),
);
const full = computed(
    () => !!room.value && room.value.occupied >= room.value.capacity,
);
const inviting = computed(
    () => !closed.value && !room.value?.entryLocked && !full.value,
);
</script>
<template>
    <Head :title="t('title')" />
    <ViewportShell
        class="display-screen"
        :data-lobby="(!game && !party) || undefined"
        :class="{ 'no-invitation': !inviting, paper: theatre && !closed }"
        display-only
    >
        <template #backdrop>
            <PaperTheatre
                v-if="requested && room && !closed"
                :room="room"
                :seconds="seconds"
                :game="game"
                :connected="connected"
                @ready="theatre = true"
                @failed="toggle(false, true)"
            />
        </template>
        <RoomNotice :message="error" />
        <MemoryStage
            v-if="room && !closed"
            :room="room"
            :game="game"
            :server-now="serverNow"
        />
        <StudioStage
            v-if="room && !closed"
            :game="game"
            :room="room"
            :connected="connected"
        />
        <BonusLaunch
            screen
            :game="game"
            :room="room"
            :server-now="serverNow"
            :connected="connected"
            :closed="closed"
        />
        <template #header
            ><span v-if="game || party || !inviting" class="screen-session"
                ><span class="font-bold text-primary">{{ room?.code }}</span
                ><img
                    v-if="room && inviting"
                    data-testid="screen-header-qr"
                    :src="`/rooms/${room.code}/qr`"
                    :alt="t('qr_alt')" /></span
            ><PartyProgress
                v-if="room && party?.phase === 'playing'"
                :party="party"
                :players="room.players"
            />
            <small v-else>{{
                room?.pointTarget === null
                    ? t('nonstop')
                    : t('point_target', { count: room?.pointTarget ?? 0 })
            }}</small
            ><button
                v-if="!closed"
                class="paper-toggle"
                type="button"
                :aria-pressed="requested"
                :aria-label="t('paper')"
                :title="t('paper')"
                @click="toggle(!requested)"
            >
                {{ t('paper_button') }}
            </button>
            <small v-if="unavailable" class="paper-error" role="status">{{
                t('paper_error')
            }}</small>
            <ScreenSound
                v-model:enabled="soundEnabled"
                v-model:volume="soundVolume"
                :theatre="theatre"
                :room="room"
                :game="game"
                :closed="closed"
                :server-now="serverNow"
                :connected="connected"
            />
            <aside
                v-if="room && inviting && !game && !party"
                class="screen-join"
                data-testid="screen-join"
            >
                <img :src="`/rooms/${room.code}/qr`" :alt="t('qr_alt')" />
                <div v-if="!game" class="screen-join-address">
                    <p class="screen-code">{{ room.code }}</p>
                    <p class="screen-manual-label">{{ t('manual') }}</p>
                    <p class="screen-manual-url">{{ manualUrl }}</p>
                </div>
            </aside>
        </template>
        <div v-if="closed" class="game-panel justify-center text-center">
            <h1 class="text-4xl">{{ t('closed') }}</h1>
        </div>
        <template v-else>
            <div class="phone-scene max-w-none" data-testid="screen-content">
                <PartyShow
                    v-if="party && room && party.phase !== 'playing'"
                    :room="room"
                    :party="party"
                    :server-now="serverNow"
                />
                <section v-else-if="!game" class="screen-lobby">
                    <div
                        v-if="room && (players.length || !inviting)"
                        data-testid="screen-preparation"
                        class="screen-preparation"
                    >
                        <GameSpotlight
                            v-if="room.gameSetup"
                            :type="room.gameSetup.type"
                            :data-theme-game="room.gameSetup.type"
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
                                room.gameSetup
                                    ? t(gameName(room.gameSetup.type))
                                    : t('waiting_chief')
                            }}
                        </h1>
                        <p
                            v-if="
                                room.gameSetup &&
                                room.gameSetup.type !== 'chain'
                            "
                        >
                            {{
                                t('setup_time', {
                                    count: room.gameSetup.rounds,
                                    seconds: room.gameSetup.duration,
                                })
                            }}
                        </p>
                        <p v-if="guests.length" role="status">
                            {{
                                t('ready_count', {
                                    count: guests.filter((p) => p.ready).length,
                                    total: guests.length,
                                })
                            }}
                        </p>
                    </div>
                    <div v-else>
                        <p class="mb-4 font-bold text-primary">
                            {{ t('screen_intro') }}
                        </p>
                        <h1>{{ t('screen_title') }}</h1>
                        <p class="my-4 text-lg text-muted-foreground">
                            {{ t('invite') }}
                        </p>
                        <Button
                            as="a"
                            size="sm"
                            variant="ghost"
                            href="/join"
                            data-testid="join-room"
                            >{{ t('join_room') }}</Button
                        >
                    </div>
                </section>
                <GamePlay
                    v-else-if="game && room"
                    :game="game"
                    :room="room"
                    :seconds="seconds"
                    :server-now="serverNow"
                    :connected="connected"
                />
            </div>
        </template>
        <template #footer
            ><PlayerDock
                v-if="room && !closed"
                :connected="connected"
                :room="room"
                :game="game"
                :server-now="serverNow"
        /></template>
    </ViewportShell>
</template>
<style src="../../../css/theatre.css"></style>
