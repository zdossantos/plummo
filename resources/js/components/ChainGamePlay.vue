<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { PencilLine, Paintbrush, MessageCircle } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import ChainDrawing from '@/components/ChainDrawing.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { appendPoint, chainPoint, pointCount } from '@/lib/chain';
import type { ChainGameState, RoomState, DrawingSender } from '@/types/rooms';
const props = defineProps<{
    game: ChainGameState;
    room: RoomState;
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    send?: DrawingSender;
}>();
const { t } = useTranslations('rooms');
const text = ref('');
const strokes = ref<number[][][]>([]);
const full = computed(
    () => strokes.value.length >= 100 || pointCount(strokes.value) >= 3000,
);
let pointer: number | null = null;
watch(
    () => [props.game.id, props.game.round.number].join(':'),
    () => {
        text.value = '';
        strokes.value = [];
        pointer = null;
    },
);
function draw(event: PointerEvent) {
    const surface = event.currentTarget as SVGSVGElement;
    const start = event.type === 'pointerdown';
    if (start) {
        if (pointer !== null || props.busy || full.value) return;
        surface.setPointerCapture(event.pointerId);
        pointer = event.pointerId;
    }
    if (pointer !== event.pointerId) return;
    if (
        !appendPoint(
            strokes.value,
            chainPoint(
                event.clientX,
                event.clientY,
                surface.getBoundingClientRect(),
            ),
            start,
        )
    )
        pointer = null;
}
function stop(event: PointerEvent) {
    if (pointer === event.pointerId) pointer = null;
}
const drawing = computed(() => props.game.phase === 'drawing');
const disabled = computed(
    () =>
        props.busy ||
        props.connected === false ||
        (drawing.value ? !strokes.value.length : !text.value.trim()),
);
function submit() {
    if (disabled.value) return;
    void props.send?.('chain', {
        game_id: props.game.id,
        round: props.game.round.number,
        ...(drawing.value
            ? { strokes: strokes.value }
            : { text: text.value.trim() }),
    });
}
</script>
<template>
    <section
        class="chain-stage"
        :class="{ compact: phone }"
        data-testid="chain-play"
    >
        <template v-if="game.phase === 'reveal'">
            <h1>
                {{
                    t(phone ? 'chain_reveal' : 'screen_story', {
                        number: game.round.index + 1,
                        total: game.round.participants.length,
                    })
                }}
            </h1>
            <div class="chain-strip">
                <article v-for="(entry, i) in game.round.entries" :key="i">
                    <h2>
                        {{ i + 1 }} ·
                        {{
                            room.players.find((p) => p.id === entry.player)
                                ?.name
                        }}
                    </h2>
                    <ChainDrawing
                        v-if="entry.strokes.length"
                        :strokes="entry.strokes"
                    />
                    <p v-else>{{ entry.text || t('chain_empty') }}</p>
                </article>
            </div>
        </template>
        <template v-else>
            <div v-if="!phone" class="relay" aria-hidden="true">
                <span
                    v-for="(icon, index) in [
                        PencilLine,
                        Paintbrush,
                        MessageCircle,
                        Paintbrush,
                    ]"
                    :key="index"
                    :class="{ active: index + 1 === game.round.number }"
                    ><component :is="icon"
                /></span>
            </div>
            <h1
                v-if="
                    !phone ||
                    !drawing ||
                    !game.me?.eligible ||
                    game.me.submitted
                "
            >
                {{ t('chain_' + game.phase) }}
            </h1>
            <p v-if="phone && !game.me?.eligible">{{ t('social_wait') }}</p>
            <p v-else-if="phone && game.me?.submitted" role="status">
                {{ t('chain_done') }}
            </p>
            <form v-else-if="phone && game.me" @submit.prevent="submit">
                <ChainDrawing
                    v-if="game.me.previous?.strokes.length"
                    :strokes="game.me.previous.strokes"
                />
                <details v-else-if="drawing" :key="game.round.number" open>
                    <summary>{{ t('chain_drawing') }}</summary>
                    <div>
                        {{ game.me.previous?.text || t('chain_missing') }}
                    </div>
                </details>
                <p v-else-if="game.round.number > 1">
                    {{ t('chain_missing') }}
                </p>
                <template v-if="drawing">
                    <ChainDrawing
                        class="touch-none select-none"
                        :aria-label="t('chain_drawing')"
                        :strokes="strokes"
                        @pointerdown="draw"
                        @pointermove="draw"
                        @pointerup="stop"
                        @pointercancel="stop"
                        @lostpointercapture="stop"
                    />
                    <p v-if="full" role="status">{{ t('chain_limit') }}</p>
                    <div class="flex justify-center gap-3">
                        <button
                            v-button-shape
                            type="button"
                            class="min-h-10 underline"
                            :disabled="busy || !strokes.length"
                            @click="strokes.pop()"
                        >
                            {{ t('chain_undo') }}
                        </button>
                        <button
                            v-button-shape
                            type="button"
                            class="min-h-10 underline"
                            :disabled="busy || !strokes.length"
                            @click="strokes = []"
                        >
                            {{ t('chain_clear') }}
                        </button>
                    </div>
                </template>
                <textarea
                    v-else
                    v-model="text"
                    :aria-label="t('chain_' + game.phase)"
                    :disabled="busy"
                    maxlength="120"
                    rows="2"
                    class="w-full rounded-xl border bg-card p-2"
                />
                <Button type="submit" :disabled="disabled">{{
                    t('chain_send')
                }}</Button>
            </form>
        </template>
    </section>
</template>
<style scoped>
.chain-stage,
form {
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    gap: 0.55rem;
    overflow-wrap: anywhere;
}
.chain-stage {
    flex: 1;
    min-height: 0;
    overflow: auto;
    text-align: center;
    font-size: clamp(1rem, 2.4vh, 2rem);
    font-weight: 700;
}
h1 {
    font-size: 1.55em;
    line-height: 1.15;
    font-weight: 900;
}
h2 {
    font-size: 0.87em;
    color: var(--primary);
}
.chain-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.5em;
}
article {
    display: flex;
    flex-direction: column;
    gap: 0.55em;
    padding: 0.6em;
    border-radius: 1em;
    background: var(--card);
    border: 1px solid var(--border);
}
article p {
    margin: auto;
}
.compact {
    font-size: 1rem;
}
.compact h1 {
    font-size: 1.16rem;
}
.compact .chain-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    font-size: 0.85rem;
}

@media (orientation: landscape) and (max-height: 520px) {
    .compact h1 {
        font-size: 1rem;
    }
    .compact form:has(svg) {
        display: grid;
        grid-template-columns: min(38vh, 38%) minmax(0, 1fr);
        align-items: center;
    }
    .compact form svg {
        grid-row: 1/5;
        grid-column: 1;
        width: min(36vh, 100%);
        height: auto;
    }
    .compact form p {
        font-size: 0.89rem;
        max-height: 3em;
        overflow: auto;
    }
    .compact .chain-strip {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}
@media (max-height: 680px) and (orientation: portrait) {
    .compact form svg {
        width: min(34dvh, 90%);
    }
}

details {
    overflow-wrap: anywhere;
    line-height: 1.2;
    padding: 0;
}
summary {
    cursor: pointer;
    color: var(--primary);
    padding: 0.4em;
}
@media (orientation: portrait) {
    .compact form:has(.touch-none) {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 0.35rem;
        font-size: clamp(14px, 4vw, 16px);
    }
    .compact form :is(details, svg, p) {
        grid-column: 1/-1;
    }
    .compact form:has(.touch-none) > div {
        gap: 0.28rem;
    }
    .compact form:has(.touch-none) button {
        padding-inline: 0.25rem;
        white-space: normal;
        line-height: 1.05;
        font-size: inherit;
    }
}
@media (min-height: 681px) and (orientation: portrait) {
    .compact form .touch-none {
        width: min(42dvh, 96%);
    }
}
.relay {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 4vw;
    margin: 7dvh auto;
    color: var(--ink);
}
.relay span {
    display: grid;
    place-items: center;
    position: relative;
    width: min(11vw, 15dvh);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: 0 0.5dvh var(--edge);
}
.relay span + span::before {
    content: '';
    position: absolute;
    right: 100%;
    width: 4vw;
    border-top: 0.65dvh dashed var(--paper);
}
.relay svg {
    width: 54%;
    height: 54%;
}
.relay .active {
    background: var(--primary);
    outline: 0.5dvh solid var(--paper);
    outline-offset: 0.6dvh;
}
</style>
