<script setup lang="ts">
import { ref } from 'vue';
import {
    Gamepad2,
    Menu,
    LockKeyhole,
    SlidersHorizontal,
    Trophy,
    MessageCircle,
    DoorOpen,
    ArrowLeft,
} from '@lucide/vue';
import RoomDrawer from '@/components/RoomDrawer.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
const view = defineModel<string>({ required: true });
const emit = defineEmits<{ chat: []; pass: [] }>();
defineProps<{
    session: boolean;
    chat: boolean;
    chatEnabled?: boolean;
    canPass?: boolean;
    compact?: boolean;
}>();
const { t } = useTranslations('interface');
const rooms = useTranslations('rooms');
const open = ref(false);
function choose(next: string) {
    if (next === 'chat') emit('chat');
    else view.value = next;
    open.value = false;
}
</script>
<template>
    <Teleport defer to=".phone-bonus-footer" :disabled="!compact"
        ><div class="game-hud-controls">
            <Button
                v-if="view !== 'play'"
                size="icon-sm"
                variant="outline"
                :aria-label="t('play')"
                @click="choose('play')"
                ><ArrowLeft
            /></Button>
            <Button
                variant="secondary"
                class="command-trigger"
                :aria-label="t('controls')"
                @click="open = true"
                ><Menu v-if="compact" /><Gamepad2 v-else /><span>{{
                    t('controls')
                }}</span></Button
            >
            <Button
                v-if="!compact && chatEnabled !== false"
                variant="outline"
                class="message-shortcut"
                :disabled="!chat"
                :aria-label="rooms.t(chat ? 'chat_label' : 'chat_unavailable')"
                :title="!chat ? rooms.t('chat_unavailable') : undefined"
                @click="choose('chat')"
                ><MessageCircle v-if="chat" /><LockKeyhole v-else /><span>{{
                    t('chat')
                }}</span></Button
            >
            <RoomDrawer
                v-model:open="open"
                :title="t('controls')"
                :description="t('controls_hint')"
                content-class="command-drawer"
                hidden-description
            >
                <div class="command-grid">
                    <slot :close="() => (open = false)" />
                    <Button
                        v-if="compact && chatEnabled !== false"
                        class="message-shortcut"
                        variant="outline"
                        :disabled="!chat"
                        @click="choose('chat')"
                        ><MessageCircle />{{ t('chat') }}</Button
                    >
                    <Button
                        v-if="canPass"
                        variant="outline"
                        @click="
                            open = false;
                            emit('pass');
                        "
                        >{{ rooms.t('social_pass') }}</Button
                    >
                    <Button class="command-play" @click="choose('play')"
                        ><Gamepad2 />{{ t('play') }}</Button
                    >
                    <Button
                        v-if="session"
                        variant="outline"
                        @click="choose('settings')"
                        ><SlidersHorizontal />{{
                            rooms.t('setup_scores')
                        }}</Button
                    >
                    <Button variant="outline" @click="choose('ranking')"
                        ><Trophy />{{ rooms.t('ranking') }}</Button
                    >
                    <Button variant="outline" @click="choose('more')"
                        ><DoorOpen />{{ t('more') }}</Button
                    >
                </div>
            </RoomDrawer>
        </div></Teleport
    >
</template>
