<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import { PartyPopper, Flag, Handshake, Shuffle, X } from '@lucide/vue';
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
const mode = ref<'express' | 'coop' | 'custom'>('express');
const formats = ['apero', 'grande', 'nuit'] as const;
const moods = [
    'chill',
    'friends',
    'chaos',
    'family',
    'competition',
    'bonding',
] as const;
const format = ref<(typeof formats)[number]>('grande');
const mood = ref<(typeof moods)[number]>('friends');
const finale = ref(true);
const missions = ref(true);
const suspend = ref(false);
const count = computed(
    () => props.room.players.filter((p) => p.status === 'connected').length,
);
const minimum = computed(() => (mode.value === 'coop' ? 2 : 3));
function show() {
    mode.value = count.value === 2 ? 'coop' : 'express';
    suspend.value = false;
    open.value = true;
}
async function prepare() {
    open.value = false;
    await post('prepare', {
        mode: mode.value === 'coop' ? 'coop' : 'express',
        ...(mode.value === 'custom'
            ? { format: format.value, mood: mood.value }
            : {}),
        finale: mode.value !== 'coop' && finale.value,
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
                    <Button
                        class="custom"
                        data-testid="party-custom"
                        :variant="mode === 'custom' ? 'default' : 'outline'"
                        :aria-pressed="mode === 'custom'"
                        @click="mode = 'custom'"
                        ><Shuffle />{{ t('custom') }}</Button
                    >
                </div>
                <template v-if="mode === 'custom'">
                    <label class="picker"
                        >{{ t('format') }}
                        <select v-model="format" data-testid="party-format">
                            <option
                                v-for="item in formats"
                                :key="item"
                                :value="item"
                            >
                                {{ t('formats.' + item) }} ·
                                {{ t('duration.' + item) }}
                            </option>
                        </select>
                    </label>
                    <label class="picker"
                        >{{ t('mood') }}
                        <select v-model="mood" data-testid="party-mood">
                            <option
                                v-for="item in moods"
                                :key="item"
                                :value="item"
                            >
                                {{ t('moods.' + item) }}
                            </option>
                        </select>
                    </label>
                    <p class="text-sm">
                        {{ t('hints.' + mood) }} {{ t('availability') }}
                    </p>
                </template>
                <p v-else>{{ t(mode + '_intro') }}</p>
                <label v-if="mode !== 'coop'"
                    ><input v-model="finale" type="checkbox" />{{
                        t('race')
                    }}</label
                >
                <p v-if="mode !== 'coop' && finale" class="text-sm">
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
.choices [data-slot='button'].custom {
    grid-column: 1 / -1;
    flex-direction: row;
}
.party-options label.picker {
    display: grid;
    gap: 4px;
}
.picker select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 6px 10px;
    border: 2px solid var(--ink);
    border-radius: 12px;
    background: var(--card);
    color: var(--ink);
    font-size: 16px;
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
