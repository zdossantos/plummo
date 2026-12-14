<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { computed, ref, watch } from 'vue';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { useTranslations } from '@/composables/useTranslations';
import { gestureFor, gestures, socialTime } from '@/lib/cast';
import GamePlummoAvatar from './GamePlummoAvatar.vue';
import type { GameState, RoomState, Player } from '@/types/rooms';
const props = defineProps<{
    room?: RoomState | null;
    game: GameState | null;
    me: Player;
    connected: boolean;
    canChat: boolean;
    busy: boolean;
    serverNow: number;
    send: (values: Record<string, unknown>) => Promise<boolean>;
}>();
const { t } = useTranslations('rooms');
const open = ref(false),
    sending = ref(false),
    target = ref(0);
const others = computed(
    () =>
        props.room?.players.filter(
            (p) => p.id !== props.me.id && p.status === 'connected',
        ) ?? [],
);
const enabled = computed(
    () =>
        props.connected &&
        props.canChat &&
        props.room?.chatEnabled &&
        socialTime(props.game) &&
        props.room.party?.duel?.stage !== 'play',
);
const wait = computed(() =>
    Math.max(
        0,
        Math.ceil((props.me.chat?.expiresAt ?? 0) - 2 - props.serverNow),
    ),
);
let press: { id: number; y: number; at: number } | undefined;
watch(
    [
        enabled,
        () => props.game?.phase,
        () => props.game?.round.number,
        () => props.game?.id,
    ],
    () => {
        open.value = false;
        press = undefined;
    },
);
watch(open, () => (target.value = 0));
async function perform(icon: string) {
    if (!enabled.value || props.busy || sending.value || wait.value) return;
    const peer = others.value.find((p) => p.id === target.value);
    if (target.value && !peer) return;
    sending.value = true;
    try {
        if (
            await props.send({
                message: peer ? icon + ' → ' + peer.name : icon,
                game_id: props.game?.id ?? null,
                round: props.game?.round.number ?? null,
            })
        )
            open.value = false;
    } finally {
        sending.value = false;
    }
}
function down(e: PointerEvent) {
    if (!enabled.value || !e.isPrimary || e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    press = { id: e.pointerId, y: e.clientY, at: e.timeStamp };
}
function up(e: PointerEvent) {
    if (!press || press.id !== e.pointerId || !enabled.value) return;
    const icon = gestureFor(e.clientY - press.y, e.timeStamp - press.at);
    press = undefined;
    if (icon && !wait.value) void perform(icon);
    else open.value = true;
}
</script>
<template>
    <GamePlummoAvatar
        class="phone-game-plummo"
        :personality="room?.memories?.personalities?.[me.id]"
        :connected="connected"
        :game="game"
        :player="me"
        :role="enabled ? 'button' : 'img'"
        :aria-label="enabled ? t('cast_title') : me.name"
        :tabindex="enabled ? 0 : undefined"
        :aria-haspopup="enabled ? 'dialog' : undefined"
        @pointerdown="down"
        @pointercancel="press = undefined"
        @pointerup="up"
        @contextmenu="enabled && $event.preventDefault()"
        @click="enabled && $event.detail === 0 && (open = true)"
        @keydown.enter.prevent="enabled && (open = true)"
        @keydown.space.prevent="enabled && (open = true)"
    />
    <Drawer v-model:open="open"
        ><DrawerContent v-if="open" class="game-drawer">
            <DrawerTitle>{{ t('cast_title') }}</DrawerTitle>
            <DrawerDescription>{{ t('cast_hint') }}</DrawerDescription>
            <label class="mt-2 flex items-center justify-center gap-2"
                >{{ t('cast_to') }}
                <select v-model="target" class="max-w-52 rounded-lg border p-2">
                    <option :value="0">{{ t('cast_all') }}</option>
                    <option v-for="p in others" :key="p.id" :value="p.id">
                        {{ p.name }}
                    </option>
                </select></label
            >
            <div class="cast-wheel">
                <button
                    v-for="(kind, icon, index) in gestures"
                    :key="icon"
                    :style="{ '--n': index }"
                    :aria-label="t('cast_' + kind)"
                    :disabled="
                        busy ||
                        sending ||
                        !!wait ||
                        (!!target && !others.some((p) => p.id === target))
                    "
                    @click="perform(icon)"
                >
                    {{ icon }}
                </button>
            </div>
            <p v-if="wait" role="status">
                {{ t('chat_wait', { count: wait }) }}
            </p>
            <DrawerClose v-button-shape class="p-3 font-bold">{{
                t('cancel')
            }}</DrawerClose>
        </DrawerContent></Drawer
    >
</template>
<style scoped>
.phone-game-plummo[role='button'] {
    pointer-events: auto;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-touch-callout: none;
}
.cast-wheel {
    margin: 8px auto;
    width: 242px;
    height: 242px;
    position: relative;
}
.cast-wheel button {
    position: absolute;
    top: 97px;
    left: 97px;
    border-radius: 50%;
    font-size: 26px;
    width: 48px;
    height: 48px;
    background: #ffedc5;
    box-shadow: 0 3px #efa951;
    transform: rotate(calc(var(--n) * 45deg)) translateY(-91px)
        rotate(calc(var(--n) * -45deg));
}
.cast-wheel button:nth-child(9) {
    transform: translateX(-27px);
}
.cast-wheel button:nth-child(10) {
    transform: translateX(27px);
}
.cast-wheel button:disabled {
    opacity: 0.55;
}
@media (max-height: 550px) {
    .cast-wheel {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        height: auto;
        gap: 4px;
        width: 256px;
    }
    .cast-wheel button:nth-child(n) {
        position: static;
        transform: none;
    }
}
</style>
