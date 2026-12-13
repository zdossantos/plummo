<script setup lang="ts">
import { computed, ref } from 'vue';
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
import {
    ChevronsUpDown,
    Cable,
    Speech,
    Brain,
    Music,
    Pencil,
    MessageSquare,
    Check,
    Shapes,
    Gavel,
    VenetianMask,
    Users,
    Heart,
    Fingerprint,
    GalleryHorizontalEnd,
} from '@lucide/vue';

import { gameModes, gameName, orderedModes } from '@/lib/setup';
import type { GameType } from '@/types/rooms';
const props = defineProps<{
    connectedPlayers: number;
    recover?: boolean;
    hasReady?: boolean;
}>();
const gameType = defineModel<GameType>({ required: true });
const { t } = useTranslations('rooms');
const desktop = useMediaQuery('(min-width: 768px)');
const ui = useTranslations('interface');

const emit = defineEmits<{ selected: [] }>();
const choosingGame = ref(false);
const icons = {
    social: Users,
    affinity: Heart,
    impostor: Fingerprint,
    chain: GalleryHorizontalEnd,
    bluff: VenetianMask,
    tribunal: Gavel,
    quiz: Brain,
    blind_test: Music,
    drawing: Pencil,
    mini_games: Shapes,
    connection: Cable,
    confession: Speech,
    phrase: MessageSquare,
};
const orderedGames = ref<GameType[]>([]);
function openPicker() {
    // Update availability live, but keep the choices under the same finger.
    orderedGames.value = orderedModes(gameType.value, props.connectedPlayers);
    choosingGame.value = true;
}
const playableGames = computed(() =>
    orderedGames.value.filter(
        (type) => props.connectedPlayers >= gameModes[type].minimum,
    ),
);
function choose(type: GameType) {
    if (
        type !== gameType.value &&
        props.hasReady &&
        !window.confirm(t('setup_switch') + ' ' + t('setup_reset'))
    )
        return;
    gameType.value = type;
    emit('selected');
    choosingGame.value = false;
}
</script>
<template>
    <label class="setup-type" for="game-type">
        <span class="font-bold">{{ t('game_type') }}</span>
        <Button
            id="game-type"
            type="button"
            variant="outline"
            data-choose-game
            aria-haspopup="dialog"
            :aria-expanded="choosingGame"
            :disabled="recover"
            @click="openPicker"
        >
            <component :is="icons[gameType]" />{{ t(gameName(gameType))
            }}<ChevronsUpDown />
        </Button>
    </label>
    <Drawer
        v-model:open="choosingGame"
        :swipe-direction="desktop ? 'right' : 'down'"
    >
        <DrawerContent
            v-if="choosingGame"
            class="game-drawer setup-game-drawer"
        >
            <DrawerTitle>{{ t('game_type') }}</DrawerTitle>
            <DrawerDescription>{{
                t('game_list', {
                    count: playableGames.length,
                    total: orderedGames.length,
                })
            }}</DrawerDescription>
            <div class="setup-game-grid">
                <Button
                    v-for="game in orderedGames"
                    :key="game"
                    :data-theme-game="game"
                    type="button"
                    variant="outline"
                    :disabled="connectedPlayers < gameModes[game].minimum"
                    :data-game-option="
                        connectedPlayers >= gameModes[game].minimum
                            ? game
                            : undefined
                    "
                    :aria-pressed="gameType === game"
                    @click="choose(game)"
                >
                    <component :is="icons[game]" aria-hidden="true" />
                    {{ t(gameName(game))
                    }}<small
                        v-if="connectedPlayers < gameModes[game].minimum"
                        >{{
                            t('min_players', { count: gameModes[game].minimum })
                        }}</small
                    >
                    <Check
                        v-if="gameType === game"
                        class="setup-game-check"
                        aria-hidden="true"
                    />
                </Button>
            </div>
            <DrawerClose as-child
                ><Button type="button">{{ ui.t('close') }}</Button></DrawerClose
            >
        </DrawerContent>
    </Drawer>
</template>
