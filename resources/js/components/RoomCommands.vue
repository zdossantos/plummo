<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { computed, ref } from 'vue';
import type { GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    meId: number;
    chief: boolean;
    busy: boolean;
    game: GameState | null;
}>();
const emit = defineEmits<{
    edit: [];
    transfer: [playerId: number];
    remove: [playerId: number];
    moderate: [settings: { entry_locked: boolean } | { chat_enabled: boolean }];
    leave: [];
    close: [];
}>();
const { t } = useTranslations('rooms');
const ui = useTranslations('interface');
const target = ref<number | ''>('');
const removedPlayerId = ref<number | ''>('');
const others = computed(() =>
    props.room.players.filter((player) => player.id !== props.meId),
);
const connectedPlayers = computed(() =>
    others.value.filter((player) => player.status === 'connected'),
);
const selectedChief = computed(() =>
    connectedPlayers.value.find((player) => player.id === target.value),
);
const selectedPlayer = computed(() =>
    others.value.find((player) => player.id === removedPlayerId.value),
);

function removePlayer() {
    const player = selectedPlayer.value;
    if (player && window.confirm(t('confirm_remove', { name: player.name }))) {
        emit('remove', player.id);
        removedPlayerId.value = '';
    }
}
function leave() {
    if (window.confirm(t('confirm_leave'))) emit('leave');
}
function close() {
    if (window.confirm(t('confirm_close'))) emit('close');
}
</script>
<template>
    <div class="game-panel">
        <div class="room-command-board">
            <div class="room-primary-actions">
                <h2 class="text-2xl">{{ ui.t('more') }}</h2>
                <Button
                    v-if="!game"
                    variant="outline"
                    :disabled="busy"
                    @click="emit('edit')"
                    >{{ t('edit') }}</Button
                >
            </div>
            <div v-if="chief" class="chief-transfer">
                <label for="new-chief">{{ t('transfer_to') }}</label
                ><select id="new-chief" v-model="target">
                    <option value="">
                        {{ t('transfer_to') }}
                    </option>
                    <option
                        v-for="player in connectedPlayers"
                        :key="player.id"
                        :value="player.id"
                    >
                        {{ player.name }}
                    </option></select
                ><Button
                    :disabled="busy || !selectedChief"
                    @click="selectedChief && emit('transfer', selectedChief.id)"
                    >{{ t('transfer') }}</Button
                >
            </div>
            <div v-if="chief" class="room-primary-actions">
                <h2 class="text-xl">
                    {{ t('moderation_title') }}
                </h2>
                <Button
                    variant="outline"
                    :disabled="busy"
                    @click="
                        emit('moderate', {
                            entry_locked: !room.entryLocked,
                        })
                    "
                    >{{
                        t(room.entryLocked ? 'entry_unlock' : 'entry_lock')
                    }}</Button
                >
                <Button
                    variant="outline"
                    :disabled="busy"
                    @click="
                        emit('moderate', {
                            chat_enabled: !room.chatEnabled,
                        })
                    "
                    >{{
                        t(room.chatEnabled ? 'chat_disable' : 'chat_enable')
                    }}</Button
                >
            </div>
            <div v-if="chief" class="chief-transfer">
                <label for="remove-player">{{ t('remove_player') }}</label>
                <select id="remove-player" v-model="removedPlayerId">
                    <option value="">
                        {{ t('choose_player') }}
                    </option>
                    <option
                        v-for="player in others"
                        :key="player.id"
                        :value="player.id"
                    >
                        {{ player.name }}
                    </option>
                </select>
                <Button
                    variant="outline"
                    :disabled="busy || !selectedPlayer"
                    @click="removePlayer"
                >
                    {{ t('remove_player') }}
                </Button>
            </div>
            <div class="room-primary-actions border-t pt-3">
                <Button variant="outline" :disabled="busy" @click="leave">{{
                    t('leave')
                }}</Button
                ><Button
                    v-if="
                        chief &&
                        (!game ||
                            game.phase === 'paused' ||
                            game.phase === 'results')
                    "
                    variant="destructive"
                    :disabled="busy"
                    @click="close"
                    >{{ t('close') }}</Button
                >
            </div>
        </div>
    </div>
</template>
