<script setup lang="ts">
import { computed } from 'vue';

import GameReadiness from '@/components/GameReadiness.vue';
import GameRules from '@/components/GameRules.vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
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
    const time = t('setup_time', {
        count: setup.rounds,
        seconds: setup.duration,
    });
    if (setup.type === 'connection')
        return time + ' · ' + t('connection_' + (setup.variant ?? 'mixed'));
    if (setup.type === 'confession' && setup.intimacy)
        return time + ' · ' + t('confession_' + setup.intimacy);
    return time;
});
</script>
<template>
    <div class="game-panel justify-center">
        <template v-if="!game && !chief && me.status === 'connected'">
            <div class="lobby-hero hero-stars">
                <PlummoAvatar :accessories="['crown']" />
            </div>
            <div class="lobby-title">
                <h1>{{ title }}</h1>
                <p v-if="room.gameSetup">
                    {{
                        room.gameSetup.type === 'chain'
                            ? t('chain_name')
                            : t(
                                  room.gameSetup.rounds === 1
                                      ? 'lobby_round'
                                      : 'lobby_rounds',
                                  {
                                      count: room.gameSetup.rounds,
                                  },
                              )
                    }}
                    ·
                    {{
                        t(
                            room.gameSetup.bonuses
                                ? 'lobby_with'
                                : 'lobby_without',
                        )
                    }}
                </p>
                <GameRules
                    v-if="room.gameSetup"
                    :live="false"
                    :type="room.gameSetup.type"
                    :trials="room.gameSetup.trials"
                />
            </div>
            <p
                v-if="changed && !me.ready"
                role="status"
                class="ready-state text-sm font-bold"
            >
                <template v-if="me.ready">✓ {{ t('ready_personal') }}</template>
                <template v-else-if="changed">{{
                    t('setup_changed')
                }}</template>
            </p>
            <GameReadiness
                :players="room.players"
                :chief-id="room.chiefId"
                :me="me"
                :revision="room.setupRevision"
                :disabled="busy || !room.gameSetup"
                @ready="emit('ready', $event)"
            />
        </template>
        <template v-else
            ><h1>{{ title }}</h1>
            <p>{{ hint }}</p>
            <GamePlummoAvatar
                :personality="room?.memories?.personalities?.[me.id]"
                :connected="connected"
                :game="game"
                :player="me"
                class="phone-plummo"
        /></template>
    </div>
</template>

<style scoped>
.lobby-title {
    position: relative;
    min-height: 44px;
}
.lobby-title :deep([data-game-rules]:not(:focus-visible)) {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
    min-height: 44px;
}

.ready-state {
    min-height: 1.25rem;
    color: var(--primary);
}
@media (max-height: 720px) {
    .game-panel:has(> .ready-state) {
        gap: 7px;
    }
    .game-panel:has(> .ready-state) > :deep(.spotlight) {
        max-height: 13dvh;
    }
}
@media (max-height: 560px) {
    .game-panel:has(> .ready-state) > :deep(.spotlight),
    .game-panel:has(> .ready-state) > :deep(.phone-plummo) {
        display: none;
    }
}
</style>
