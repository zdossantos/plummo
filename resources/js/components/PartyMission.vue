<script setup lang="ts">
import { computed, inject, ref } from 'vue';
import { LockKeyhole } from '@lucide/vue';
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
import type { PartyState } from '@/types/rooms';
const props = defineProps<{
    party: PartyState;
    playerId: number;
    busy: boolean;
}>();
const post = inject(postParty)!;
const { t } = useTranslations('party');
const open = ref(false);
const revealed = computed(() =>
    props.party.reveals.find((r) => r.player === props.playerId),
);
async function reveal() {
    if (await post('reveal')) open.value = false;
}
</script>
<template>
    <Button
        :size="party.phase === 'awards' ? 'default' : 'icon-sm'"
        :class="{ 'mission-trigger': party.phase === 'playing' }"
        :variant="party.phase === 'awards' ? 'outline' : 'ghost'"
        :aria-label="t('secret')"
        @click="open = true"
        ><LockKeyhole />
        <span v-if="party.phase === 'awards'">{{ t('secret') }}</span></Button
    >
    <Drawer v-model:open="open">
        <DrawerContent v-if="open" class="game-drawer secret-card">
            <DrawerTitle>{{ t('secret') }}</DrawerTitle>
            <DrawerDescription>{{
                t(
                    revealed
                        ? 'revealed'
                        : party.phase === 'awards'
                          ? 'vote.offer'
                          : 'secret_hint',
                )
            }}</DrawerDescription>
            <p v-if="revealed || party.mission" class="text-lg font-bold">
                {{ revealed?.text ?? party.mission }}
            </p>
            <Button
                v-if="!revealed && !party.mission"
                :disabled="busy"
                @click="post('volunteer')"
                >{{ t('volunteer') }}</Button
            >
            <Button
                v-if="!revealed && party.mission"
                :disabled="busy"
                @click="reveal"
                >{{ t('reveal') }}</Button
            >
            <DrawerClose as-child
                ><Button variant="outline">{{
                    t('close')
                }}</Button></DrawerClose
            >
        </DrawerContent>
    </Drawer>
</template>
<style scoped>
.secret-card.game-drawer {
    width: min(calc(100vw - 24px), 480px);
    margin-inline: auto;
    height: auto;
    overflow: auto;
}
.mission-trigger[data-slot='button'] {
    --control-padding: 4px;
    --control-height: 36px;
    width: 36px;
}
</style>
