<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { reactions } from '@/lib/roomEnergy';
import { computed, ref } from 'vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, Player } from '@/types/rooms';
const props = defineProps<{
    me: Player;
    game: GameState | null;
    serverNow: number;
    busy: boolean;
    connected: boolean;
    canChat: boolean;
    send: (values: Record<string, unknown>) => Promise<boolean>;
}>();
const { t } = useTranslations('rooms');
const message = defineModel<string>({ required: true });
const sending = ref(false);
const remaining = computed(() =>
    Math.max(
        0,
        Math.ceil((props.me.chat?.expiresAt ?? 0) - 2 - props.serverNow),
    ),
);
const count = computed(() => Array.from(message.value).length);
function input(event: Event) {
    message.value = Array.from((event.target as HTMLInputElement).value)
        .slice(0, 80)
        .join('');
    (event.target as HTMLInputElement).value = message.value;
}
async function submit(text = message.value) {
    if (
        sending.value ||
        props.busy ||
        !props.connected ||
        !props.canChat ||
        remaining.value ||
        !text.trim()
    )
        return;
    sending.value = true;
    try {
        await props.send({
            message: text,
            game_id: props.game?.id ?? null,
            round: props.game?.round.number ?? null,
        });
    } finally {
        sending.value = false;
    }
}
</script>
<template>
    <form class="chat-composer" @submit.prevent="submit()">
        <label for="chat-message" class="block font-bold">{{
            t('chat_label')
        }}</label>
        <p id="chat-hint" class="mt-1 text-sm text-muted-foreground">
            {{ canChat ? t('chat_hint') : t('chat_unavailable') }}
        </p>
        <div
            v-if="
                canChat && (!game || ['results', 'reveal'].includes(game.phase))
            "
            class="chat-reactions mt-2 grid grid-cols-4 gap-1"
        >
            <button
                v-for="emoji in reactions"
                :key="emoji"
                v-button-shape
                type="button"
                class="rounded-[var(--button-radius)] bg-primary/10 py-2 text-2xl active:scale-90 disabled:opacity-40"
                :disabled="sending || busy || !connected || remaining > 0"
                @click="submit(emoji)"
            >
                {{ emoji }}
            </button>
        </div>
        <input
            id="chat-message"
            :value="message"
            type="text"
            autocomplete="off"
            aria-describedby="chat-hint chat-count"
            :disabled="sending"
            class="mt-3 w-full rounded-xl border border-primary/20 bg-background px-4 py-3"
            @input="input"
        />
        <div class="mt-3 flex items-center justify-between gap-3">
            <span
                id="chat-count"
                class="text-sm tabular-nums text-muted-foreground"
                >{{ count }}/80</span
            >
            <Button
                type="submit"
                :disabled="
                    busy ||
                    sending ||
                    !connected ||
                    !canChat ||
                    remaining > 0 ||
                    !message.trim()
                "
                >{{
                    remaining
                        ? t('chat_wait', { count: remaining })
                        : t('chat_send')
                }}</Button
            >
        </div>
    </form>
</template>
