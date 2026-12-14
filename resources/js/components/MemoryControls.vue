<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { Camera, Trophy, SkipForward } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import MemoryRecap from '@/components/MemoryRecap.vue';
import MemoryPhoto from '@/components/MemoryPhoto.vue';
import { postParty } from '@/lib/party';
import { shownAward } from '@/lib/memories';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, RoomState, Player } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    game?: GameState | null;
    me: Player;
    serverNow: number;
}>();
const { t } = useTranslations('memories');
const post = inject(postParty);
const memory = computed(() => props.room.memories);
const playing = computed(() => shownAward(memory.value, props.serverNow));
const results = computed(() =>
    props.room.party
        ? props.room.party.phase === 'awards'
        : props.game?.phase === 'results',
);
const lobby = computed(() => !props.game && !props.room.party);
const open = ref(false);
const skip = computed(
    () => props.room.chiefId === props.me.id && !!playing.value,
);
const choices = ['classic', 'shy', 'joker', 'star'] as const;
const selected = computed(
    () => memory.value?.personalities?.[props.me.id] ?? 'classic',
);
watch([lobby, results, () => props.game?.id], () => (open.value = false));
async function showOrSkip() {
    if (skip.value)
        await post?.('memory_skip', { game_id: memory.value?.gameId });
    else open.value = true;
}
async function replay() {
    if (await post?.('memory_replay', { game_id: memory.value?.gameId }))
        open.value = false;
}
</script>
<template>
    <template
        v-if="
            me.status === 'connected' &&
            (lobby || results || memory?.owned?.length)
        "
    >
        <Button
            variant="outline"
            type="button"
            class="memory-control"
            :aria-label="t(skip ? 'skip' : 'album')"
            :title="t(skip ? 'skip' : 'album')"
            @click="showOrSkip"
        >
            <SkipForward v-if="skip" aria-hidden="true" />
            <Camera v-else aria-hidden="true" />{{ t(skip ? 'skip' : 'album') }}
        </Button>
        <Drawer v-model:open="open">
            <DrawerContent v-if="open" class="game-drawer memory-drawer">
                <DrawerTitle>{{ t('album') }}</DrawerTitle>
                <DrawerDescription>{{
                    t(lobby || results ? 'privacy' : 'revoke_hint')
                }}</DrawerDescription>
                <Button
                    v-if="room.chiefId === me.id && memory?.awards?.length"
                    variant="outline"
                    @click="skip ? showOrSkip() : replay()"
                >
                    <Trophy />{{ t(skip ? 'skip' : 'replay') }}
                </Button>
                <Button
                    v-for="item in memory?.owned"
                    :key="item.game_id + '-' + item.round"
                    variant="outline"
                    @click="post?.('memory_revoke', item)"
                    >{{ t('revoke', { number: item.round }) }}</Button
                >
                <MemoryRecap
                    v-if="results && memory?.recap"
                    :room="room"
                    :recap="memory.recap"
                />
                <fieldset v-if="lobby || results">
                    <legend class="mb-2 font-bold">
                        {{ t('personality') }}
                    </legend>
                    <div class="grid grid-cols-2 gap-2">
                        <Button
                            v-for="choice in choices"
                            :key="choice"
                            class="min-h-12 gap-1 px-1 py-1 has-[>svg]:px-1"
                            :variant="
                                selected === choice ? 'default' : 'outline'
                            "
                            :aria-pressed="selected === choice"
                            @click="
                                post?.('memory_personality', {
                                    personality: choice,
                                })
                            "
                            ><PlummoAvatar
                                aria-hidden="true"
                                class="size-10 shrink-0"
                                :color="me.color"
                                :accessories="me.accessories"
                                :personality="
                                    choice === 'classic' ? undefined : choice
                                "
                                :motion="
                                    choice === selected ? 'hello' : undefined
                                "
                            />{{ t(choice) }}</Button
                        >
                    </div>
                </fieldset>
                <MemoryPhoto v-if="lobby || results" :room="room" />
                <DrawerClose as-child
                    ><Button variant="outline">{{
                        t('close')
                    }}</Button></DrawerClose
                >
            </DrawerContent>
        </Drawer>
    </template>
</template>
<style scoped>
.memory-drawer.game-drawer {
    width: min(calc(100vw - 24px), 480px);
    margin-inline: auto;
    height: auto;
    max-height: 92dvh;
    overflow: auto;
}
.memory-drawer > * {
    flex-shrink: 0;
}
</style>
