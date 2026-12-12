<script setup lang="ts">
import { ref } from 'vue';
import { useTranslations } from '@/composables/useTranslations';
import { useMediaQuery } from '@vueuse/core';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import PagedList from '@/components/PagedList.vue';
import TextReader from '@/components/TextReader.vue';

import type { MiniTrial, GameType } from '@/types/rooms';
import type { GameOptions } from '@/composables/useGameOptions';
import { Brain, Shapes, Check, MessageSquare } from '@lucide/vue';
defineProps<{
    gameType: GameType;
    packs: GameOptions['packs'];
    loading: boolean;
    playableTrials: MiniTrial[];
    summary: string;
}>();
const selected = defineModel<number[]>('selected', { required: true });
const selectedTrials = defineModel<MiniTrial[]>('selectedTrials', {
    required: true,
});
const trialLabels = {
    memory: 'mini_memory',
    hide: 'mini_hide',
    count: 'mini_count_name',
    cups: 'mini_cups',
    author: 'mini_author',
};
const trialIcons = {
    memory: Brain,
    hide: Shapes,
    count: Check,
    cups: Shapes,
    author: MessageSquare,
};
const { t } = useTranslations('rooms');
const desktop = useMediaQuery('(min-width: 768px)');
const ui = useTranslations('interface');

const choosingPacks = ref(false);
</script>
<template>
    <div class="setup-pack-choice col-span-full">
        <span class="font-bold">{{
            t(gameType === 'mini_games' ? 'mini_trials' : 'packs_label')
        }}</span>
        <Button
            type="button"
            variant="outline"
            aria-haspopup="dialog"
            :aria-expanded="choosingPacks"
            data-choose-packs
            @click="choosingPacks = true"
            >{{ summary }}</Button
        >
    </div>
    <Drawer
        v-model:open="choosingPacks"
        :swipe-direction="desktop ? 'right' : 'down'"
    >
        <DrawerContent
            v-if="choosingPacks"
            class="game-drawer setup-pack-drawer"
        >
            <DrawerTitle>{{
                t(gameType === 'mini_games' ? 'mini_trials' : 'packs_label')
            }}</DrawerTitle>
            <DrawerDescription>{{
                t(gameType === 'mini_games' ? 'mini_trials_hint' : 'packs_hint')
            }}</DrawerDescription>
            <div v-if="gameType === 'mini_games'" class="mini-trial-list">
                <label v-for="trial in playableTrials" :key="trial">
                    <input
                        v-model="selectedTrials"
                        type="checkbox"
                        :value="trial"
                        :data-mini-trial="trial"
                    />
                    <component :is="trialIcons[trial]" aria-hidden="true" />
                    <span>{{ t(trialLabels[trial]) }}</span>
                </label>
            </div>
            <PagedList v-else :items="packs" :row-height="60">
                <template #default="{ item: pack }">
                    <label
                        class="flex items-center gap-3 rounded-xl bg-accent/30 px-4 py-3"
                    >
                        <input
                            v-model="selected"
                            type="checkbox"
                            :value="pack.id"
                            :disabled="
                                !selected.includes(pack.id) &&
                                selected.length >= 3
                            "
                        />
                        <span class="text-summary">{{ pack.name }}</span>
                        <TextReader :text="pack.name" />
                    </label>
                </template>
            </PagedList>
            <p v-if="gameType !== 'mini_games' && !loading && !packs.length">
                {{ t('no_packs') }}
            </p>
            <DrawerClose as-child
                ><Button type="button">{{ ui.t('close') }}</Button></DrawerClose
            >
        </DrawerContent>
    </Drawer>
</template>
