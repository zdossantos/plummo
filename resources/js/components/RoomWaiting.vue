<script setup lang="ts">
import { computed } from 'vue';
import GameSpotlight from '@/components/GameSpotlight.vue';
import GameReadiness from '@/components/GameReadiness.vue';
import GameRules from '@/components/GameRules.vue';
import GamePlummoAvatar from '@/components/GamePlummoAvatar.vue';
import { gameName } from '@/lib/setup';
import { useTranslations } from '@/composables/useTranslations';
import type { Player, GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    me: Player;
    game: GameState | null;
    busy: boolean;
    chief: boolean;
    connected: boolean;
    changed: boolean;
}>();
const emit = defineEmits<{ ready: [ready: boolean] }>();
const { t } = useTranslations('rooms');
const title = computed(() => {
    if (props.me.status === 'waiting') return t('waiting');
    if (props.chief) return t('session_results');
    const setup = props.room.gameSetup;
    return t(setup ? gameName(setup.type) : 'waiting_chief');
});
const hint = computed(() => {
    if (props.chief) return t('target_reached');
    if (props.me.status === 'waiting') return t('waiting_next');
    const setup = props.room.gameSetup;
    if (!setup || setup.type === 'chain') return t('phone_hint');
    return t('setup_time', { count: setup.rounds, seconds: setup.duration });
});
</script>
<template>
    <div class="game-panel justify-center">
        <GameSpotlight
            v-if="!chief && room.gameSetup && me.status === 'connected'"
            :type="room.gameSetup.type"
            :data-theme-game="room.gameSetup.type"
        />
        <h1 class="text-3xl">{{ title }}</h1>
        <p>{{ hint }}</p>
        <template v-if="!game && !chief && me.status === 'connected'">
            <p v-if="room.gameSetup?.bonuses">
                {{ t('bonus_enable') }}
            </p>
            <p v-if="room.gameSetup?.allow_repeats">
                {{ t('setup_repeats') }}
            </p>
            <p v-if="changed && !me.ready" role="status">
                {{ t('setup_changed') }}
            </p>
            <GameRules
                v-if="room.gameSetup"
                :type="room.gameSetup.type"
                :trials="room.gameSetup.trials"
            />
            <GameReadiness
                :players="room.players"
                :chief-id="room.chiefId"
                :me="me"
                :revision="room.setupRevision"
                :disabled="busy || !room.gameSetup"
                @ready="emit('ready', $event)"
            />
        </template>
        <GamePlummoAvatar
            :connected="connected"
            :game="game"
            :player="me"
            class="phone-plummo"
        />
    </div>
</template>
