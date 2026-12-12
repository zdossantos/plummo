<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import { PartyPopper, Flag, Handshake, X } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { useTranslations } from '@/composables/useTranslations';
import { postParty } from '@/lib/party';
import type { RoomState } from '@/types/rooms';
const props = defineProps<{ room: RoomState; busy: boolean }>();
const post = inject(postParty)!;
const { t } = useTranslations('party');
const desktop = useMediaQuery('(min-width:768px)');
const open = ref(false);
const mode = ref<'express' | 'coop'>('express');
const finale = ref(true);
const missions = ref(true);
const suspend = ref(false);
const count = computed(
    () => props.room.players.filter((p) => p.status === 'connected').length,
);
const minimum = computed(() => (mode.value === 'express' ? 3 : 2));
function show() {
    mode.value = count.value === 2 ? 'coop' : 'express';
    suspend.value = false;
    open.value = true;
}
async function prepare() {
    open.value = false;
    await post('prepare', {
        mode: mode.value,
        finale: mode.value === 'express' && finale.value,
        missions: missions.value,
        suspend_target: suspend.value,
    });
}
</script>
<template>
    <Button
        class="party-trigger"
        variant="secondary"
        data-testid="party-open"
        @click="show"
        ><PartyPopper />{{ t('title') }}</Button
    >
    <Drawer v-model:open="open" :swipe-direction="desktop ? 'right' : 'down'">
        <DrawerContent v-if="open" class="game-drawer party-drawer">
            <div class="flex items-center justify-between gap-2">
                <DrawerTitle>{{ t('title') }}</DrawerTitle>
                <DrawerClose as-child
                    ><Button
                        size="icon-sm"
                        variant="outline"
                        :aria-label="t('close')"
                        ><X /></Button
                ></DrawerClose>
            </div>
            <DrawerDescription class="sr-only">{{
                t('description')
            }}</DrawerDescription>
            <div class="party-options">
                <div class="choices">
                    <Button
                        :variant="mode === 'express' ? 'default' : 'outline'"
                        :aria-pressed="mode === 'express'"
                        @click="mode = 'express'"
                        ><Flag />{{ t('express') }}</Button
                    >
                    <Button
                        :variant="mode === 'coop' ? 'default' : 'outline'"
                        :aria-pressed="mode === 'coop'"
                        @click="mode = 'coop'"
                        ><Handshake />{{ t('coop') }}</Button
                    >
                </div>
                <p>{{ t(mode + '_intro') }}</p>
                <label v-if="mode === 'express'"
                    ><input v-model="finale" type="checkbox" />{{
                        t('race')
                    }}</label
                >
                <p v-if="mode === 'express' && finale" class="text-sm">
                    {{ t('race_rule') }}
                </p>
                <label
                    ><input v-model="missions" type="checkbox" />{{
                        t('missions')
                    }}</label
                >
                <label v-if="room.pointTarget !== null"
                    ><input v-model="suspend" type="checkbox" />{{
                        t('suspend', { count: room.pointTarget })
                    }}</label
                >
                <p v-if="count < minimum" role="status">
                    {{ t('minimum', { count: minimum }) }}
                </p>
            </div>
            <Button
                data-testid="party-prepare"
                :disabled="
                    busy ||
                    count < minimum ||
                    (room.pointTarget !== null && !suspend)
                "
                @click="prepare"
                >{{ t('prepare') }}</Button
            >
        </DrawerContent>
    </Drawer>
</template>
<style scoped>
.party-trigger[data-slot='button'] {
    --control-height: 34px;
    --control-padding: 5px 10px;
    --button-depth: 3px;
}
.party-drawer.game-drawer[data-swipe-direction='down'] {
    height: min(650px, calc(100dvh - 24px));
}
.party-options {
    display: flex;
    flex-direction: column;
    overflow: auto;
    gap: 10px;
    min-height: 0;
    flex: 1;
}
.choices {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}
.choices [data-slot='button'] {
    --control-padding: 8px 4px;
    flex-direction: column;
}
.choices svg {
    width: 24px;
    height: 24px;
}
.party-options label {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: bold;
    cursor: pointer;
}
.party-options input[type='checkbox'] {
    flex: none;
    width: 22px;
    height: 22px;
    accent-color: var(--ink);
}
</style>
