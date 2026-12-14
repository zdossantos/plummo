<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { useMediaQuery } from '@vueuse/core';
import {
    ChevronRight,
    PartyPopper,
    Flag,
    Handshake,
    Shuffle,
    Swords,
    X,
} from '@lucide/vue';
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
const rooms = useTranslations('rooms');
const { t } = useTranslations('party');
const { t: extras } = useTranslations('extras');
const opponents = computed(() =>
    props.room.players.filter(
        (p) => p.status === 'connected' && p.id !== props.room.chiefId,
    ),
);
const opponent = ref<number>();
const kind = ref('random');
const duel = ref(false);
function challenge() {
    kind.value = count.value === 2 ? 'series' : 'random';
    duel.value = true;
    opponent.value = opponents.value[0]?.id;
    open.value = true;
}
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
    duel.value = false;
    mode.value = count.value === 2 ? 'coop' : 'express';
    suspend.value = false;
    open.value = true;
}
async function prepare() {
    open.value = false;
    if (duel.value) {
        await post('challenge', { owner: opponent.value, option: kind.value });
        return;
    }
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
    <div
        class="other-modes"
        data-testid="other-modes"
        role="group"
        :aria-label="rooms.t('party_other')"
    >
        <Button
            class="party-trigger"
            type="button"
            variant="outline"
            data-testid="party-open"
            @click="show"
            ><PartyPopper />{{ extras('duel.party') }}<ChevronRight
        /></Button>
        <Button
            class="party-trigger"
            type="button"
            variant="outline"
            data-testid="duel-open"
            :disabled="busy || !opponents.length"
            @click="challenge"
            ><Swords />{{ extras(count === 2 ? 'duel.series' : 'duel.direct')
            }}<ChevronRight
        /></Button>
    </div>
    <Drawer v-model:open="open" :swipe-direction="desktop ? 'right' : 'down'">
        <DrawerContent v-if="open" class="game-drawer party-drawer">
            <div class="flex items-center justify-between gap-2">
                <DrawerTitle>{{
                    duel ? extras('duel.direct') : t('title')
                }}</DrawerTitle>
                <DrawerClose as-child
                    ><Button
                        size="icon-sm"
                        variant="outline"
                        :aria-label="t('close')"
                        ><X /></Button
                ></DrawerClose>
            </div>
            <DrawerDescription class="sr-only">{{
                duel
                    ? extras(
                          kind === 'series' ? 'duel.seriesIntro' : 'duel.intro',
                      )
                    : t('description')
            }}</DrawerDescription>
            <div v-if="duel" class="party-options">
                <p>
                    {{
                        extras(
                            kind === 'series'
                                ? 'duel.seriesIntro'
                                : 'duel.intro',
                        )
                    }}
                </p>
                <label class="picker"
                    >{{ extras('duel.opponent') }}
                    <select v-model="opponent" data-testid="duel-opponent">
                        <option
                            v-for="player in opponents"
                            :key="player.id"
                            :value="player.id"
                        >
                            {{ player.name }}
                        </option>
                    </select>
                </label>
                <label class="picker"
                    >{{ extras('duel.kind') }}
                    <select v-model="kind" data-testid="duel-kind">
                        <option
                            v-for="item in [
                                ...(count === 2 ? ['series'] : []),
                                'random',
                                'math',
                                'reflex',
                                'focus',
                                'memory',
                                'odd',
                                'bluff',
                            ]"
                            :key="item"
                            :value="item"
                        >
                            {{ extras('duel.' + item) }}
                        </option>
                    </select>
                </label>
                <p v-if="kind !== 'random' && kind !== 'series'">
                    {{ extras('duel.rules.' + kind) }}
                </p>
            </div>
            <div v-else class="party-options">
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
                <details>
                    <summary class="cursor-pointer font-bold">
                        {{ rooms.t('party_rules') }}
                    </summary>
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
                </details>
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
                v-if="duel"
                data-testid="duel-invite"
                :disabled="
                    busy ||
                    (kind === 'series' && count !== 2) ||
                    !opponents.some((p) => p.id === opponent)
                "
                @click="prepare"
                >{{ extras('duel.invite') }}</Button
            >
            <Button
                v-else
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
.other-modes {
    display: grid;
    gap: 10px;
    padding: 0;
}

.other-modes .party-trigger[data-slot='button'] {
    --control-height: 46px;
    justify-content: space-between;
    width: 100%;
    padding-inline: 16px;
    background: var(--pink);
    color: var(--ink);
    font-size: clamp(15px, 4.5vw, 19px);
    min-width: 0;
    --control-padding: 5px 10px;
    --button-depth: 3px;
}
.other-modes .party-trigger[data-testid='duel-open'] {
    background: var(--mint);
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
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
}
.choices [data-slot='button'] {
    --control-padding: 8px 4px;
    flex-direction: row;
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
    background: var(--paper);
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
