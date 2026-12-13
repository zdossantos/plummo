<script setup lang="ts">
import { Check } from '@lucide/vue';
import { computed } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { Player } from '@/types/rooms';
const props = defineProps<{
    players: Player[];
    me: Player;
    disabled: boolean;
    revision?: number;
    chiefId: number | null;
}>();
const emit = defineEmits<{ ready: [value: boolean] }>();
const { t } = useTranslations('rooms');
const playersHere = computed(() =>
    props.players.filter((p) => p.status === 'connected'),
);
</script>
<template>
    <div class="readiness-actions" :data-setup-revision="revision">
        <ul
            class="lobby-players"
            :class="{ dense: playersHere.length > 4 }"
            aria-live="polite"
        >
            <li v-for="player in playersHere" :key="player.id">
                <PlummoAvatar
                    :color="player.color"
                    :accessories="player.accessories"
                    still
                />
                <span v-if="playersHere.length > 4 && player.id === me.id">{{
                    t('lobby_you')
                }}</span>
                <span
                    v-else
                    class="flex min-w-0"
                    :title="player.name"
                    :aria-label="player.name"
                    ><span class="truncate">{{
                        Array.from(player.name).slice(0, -3).join('')
                    }}</span
                    ><span class="shrink-0">{{
                        Array.from(player.name).slice(-3).join('')
                    }}</span></span
                >
                <strong>{{
                    t(
                        player.id === chiefId
                            ? 'lobby_host'
                            : player.ready
                              ? 'ready_yes'
                              : 'ready_waiting',
                    )
                }}</strong>
            </li>
        </ul>
        <Button
            v-if="me.id !== chiefId"
            type="button"
            data-ready
            :aria-pressed="me.ready"
            :variant="me.ready ? 'outline' : 'secondary'"
            :disabled="disabled || me.status !== 'connected'"
            @click="emit('ready', !me.ready)"
            ><Check v-if="me.ready" />{{
                t(me.ready ? 'ready_withdraw' : 'ready_confirm')
            }}</Button
        >
    </div>
</template>
