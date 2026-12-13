<script setup lang="ts">
import { computed, ref } from 'vue';
import { UsersRound } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import PagedList from '@/components/PagedList.vue';
import RoomDrawer from '@/components/RoomDrawer.vue';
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
const open = ref(false);
const expected = computed(() =>
    props.players.filter(
        (player) =>
            player.status === 'connected' && player.id !== props.chiefId,
    ),
);
const missing = computed(() => expected.value.filter((p) => !p.ready));
const count = computed(
    () => expected.value.filter((player) => player.ready).length,
);
</script>
<template>
    <div class="readiness-actions" :data-setup-revision="revision">
        <Button
            v-if="me.id !== chiefId"
            type="button"
            data-ready
            :variant="me.ready ? 'outline' : 'secondary'"
            :disabled="disabled || me.status !== 'connected'"
            @click="emit('ready', !me.ready)"
            >{{ t(me.ready ? 'ready_withdraw' : 'ready_confirm') }}</Button
        >
        <p
            v-if="!expected.length"
            role="status"
            class="w-full text-center font-bold"
        >
            {{ t('solo_session') }}
        </p>
        <Button
            v-else
            aria-haspopup="dialog"
            :aria-expanded="open"
            type="button"
            variant="outline"
            class="ready-meter"
            :style="{
                '--ready': (100 * count) / expected.length + '%',
            }"
            @click="open = true"
            ><UsersRound aria-hidden="true" /><span class="truncate">{{
                (me.id === chiefId || me.ready) && missing.length === 1
                    ? t('waiting_for', { name: missing[0].name })
                    : t('ready_count', { count, total: expected.length })
            }}</span></Button
        >
    </div>
    <RoomDrawer
        v-model:open="open"
        :title="t('ready_players')"
        :description="t('ready_hint')"
    >
        <PagedList :items="expected" :row-height="48">
            <template #default="{ item }"
                ><div class="flex items-center justify-between gap-3">
                    <span class="text-summary">{{ item.name }}</span
                    ><strong>{{
                        t(item.ready ? 'ready_yes' : 'ready_waiting')
                    }}</strong>
                </div></template
            >
        </PagedList>
    </RoomDrawer>
</template>
