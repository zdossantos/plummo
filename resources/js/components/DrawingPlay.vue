<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import {
    Check,
    SendHorizontal,
    PaintBucket,
    Eraser,
    Undo2,
    Palette,
} from '@lucide/vue';
import palette from '@/assets/ink.json';
import catalog from '../../../public/plummo/catalog.json';
import BonusEffects from '@/components/BonusEffects.vue';
import { activeBonusEffects } from '@/lib/bonuses';
import { postParty } from '@/lib/party';
import { computed, inject, ref, watch } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';

import DrawingBoard from '@/components/DrawingBoard.vue';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { DrawingGameState, DrawingSender, RoomState } from '@/types/rooms';
const props = defineProps<{
    game: DrawingGameState;
    room: RoomState;
    serverNow?: number;
    seconds?: number | string;
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    send?: DrawingSender;
}>();
const { t } = useTranslations('rooms');
const { t: ti } = useTranslations('interface');
const effects = computed(() =>
    activeBonusEffects(
        props.game.bonuses?.effects ?? [],
        props.serverNow ?? Date.now() / 1000,
        props.game.phase,
    ),
);
const paint = computed(() =>
    effects.value.some((effect) => effect.kind === 'paint'),
);
const pink = '#f05a78';
const paintColor = ref(pink);
watch(paint, () => {
    paintColor.value = pink;
});
const effectiveColor = computed(() =>
    paint.value ? paintColor.value : color.value,
);
const settingsOpen = ref(false);
const guess = ref('');
const guessInput = ref<HTMLInputElement>();
const lastGuess = ref('');
const black = palette[0]!;
const selected = ref(palette[4]!);
const color = ref(black);
const width = ref(4);
const tool = ref<'brush' | 'fill' | 'erase'>('brush');
const pending = ref(false);
function ink(value: string) {
    if (paint.value) paintColor.value = value;
    else {
        color.value = value;
        if (value !== black) selected.value = value;
    }
    tool.value = 'brush';
}
const artist = computed(() =>
    props.room.players.find((p) => p.id === props.game.round.artistId),
);
const solved = computed(() => {
    const { awards, artistId, guesses } = props.game.round;
    const ids = Object.keys(awards)
        .map(Number)
        .filter((id) => id !== artistId);
    const latest = guesses?.findLast((g) => g.found)?.playerId ?? ids.at(-1);
    return {
        count: ids.length,
        names: props.room.players
            .filter((p) => ids.includes(p.id))
            .map((p) => p.name)
            .join(' · '),
        name: props.room.players.find((p) => p.id === latest)?.name,
    };
});
const solvedText = computed(() =>
    solved.value.name
        ? t('drawing_solved_by', {
              name: solved.value.name,
              count: solved.value.count,
              total: Math.max(
                  solved.value.count,
                  props.room.players.length - 1,
              ),
          })
        : String(solved.value.count),
);

const costume = computed(() =>
    artist.value?.accessories?.filter(
        (id) =>
            !catalog.accessories.some((a) => a.id === id && a.slot === 'head'),
    ),
);
const editable = computed(
    () => !!props.phone && props.game.me?.canDraw && props.connected !== false,
);
const post = inject(postParty);
const memories = useTranslations('memories');
const sharing = computed(() =>
    props.room.memories?.owned?.some(
        (item) =>
            item.game_id === props.game.id &&
            item.round === props.game.round.number,
    ),
);
const canGuess = computed(() => !!props.phone && props.game.me?.canGuess);
async function sendDrawingAction(
    action: string,
    values: Record<string, unknown>,
) {
    return (
        (await props.send?.(action, {
            game_id: props.game.id,
            round: props.game.round.number,
            revision: props.game.round.revision,
            ...values,
        })) ?? false
    );
}
async function submit() {
    const sent = guess.value.trim();
    const round = props.game.round.number;
    if (!sent || props.busy || props.connected === false) return;
    guessInput.value?.focus({ preventScroll: true });
    if (
        (await sendDrawingAction('guess', { guess: sent })) &&
        props.game.round.number === round
    ) {
        lastGuess.value = sent;
        if (guess.value.trim() === sent) guess.value = '';
    }
}
watch(
    () => props.game.round.number,
    () => {
        guess.value = '';
        lastGuess.value = '';
        settingsOpen.value = false;
        pending.value = false;
        tool.value = 'brush';
    },
);
</script>
<template>
    <div class="drawing-scene">
        <h1
            v-if="game.phase === 'waiting'"
            class="my-8 text-center text-3xl font-black"
        >
            {{ t('drawing_waiting') }}
        </h1>
        <template v-else-if="game.phase === 'selecting'">
            <h1 class="text-lg font-black lg:text-2xl">
                {{
                    t(
                        phone && game.me?.words.length
                            ? 'drawing_choose'
                            : 'drawing_choosing',
                        { name: artist?.name ?? '' },
                    )
                }}
            </h1>
            <div v-if="phone" class="grid gap-4">
                <button
                    v-if="post && game.me?.words.length"
                    type="button"
                    class="flex items-center gap-2 text-left text-sm font-bold"
                    role="checkbox"
                    :aria-checked="!!sharing"
                    @click="
                        post(sharing ? 'memory_revoke' : 'memory_share', {
                            game_id: game.id,
                            round: game.round.number,
                        })
                    "
                >
                    <span
                        aria-hidden="true"
                        class="grid size-6 shrink-0 place-items-center rounded-lg border-2 border-current"
                        >{{ sharing ? '✓' : '' }}</span
                    >
                    {{ memories.t('consent') }}
                </button>
                <Button
                    v-for="(word, index) in game.me?.words"
                    :key="index"
                    data-testid="drawing-word"
                    class="h-auto whitespace-normal py-5 text-xl"
                    :disabled="busy"
                    @click="sendDrawingAction('choose', { choice: index })"
                    >{{ word }}</Button
                >
            </div>
        </template>
        <template v-else>
            <h1
                v-if="
                    !phone ||
                    game.round.word ||
                    (!game.me?.canDraw && !canGuess)
                "
                class="text-summary text-lg font-black lg:text-2xl"
            >
                {{
                    t(game.round.word ? 'drawing_revealed' : 'drawing_artist', {
                        word: game.round.word ?? '',
                        name: artist?.name ?? '',
                    })
                }}
            </h1>
            <p
                v-if="game.phase === 'artist_missing'"
                class="text-sm font-semibold"
            >
                {{ t('drawing_absent') }}
            </p>
            <p
                v-if="phone && game.me?.word && !game.round.word"
                class="drawing-progress text-sm font-bold"
            >
                <span
                    :style="{ visibility: solved.count ? 'visible' : 'hidden' }"
                    role="status"
                    aria-atomic="true"
                    ><Check aria-hidden="true" class="inline size-4" />{{
                        solvedText
                    }}</span
                >
            </p>
            <div
                v-if="!phone || !!game.me?.word"
                class="drawing-stage"
                :class="{
                    'with-guesses': !phone,
                    'wide-canvas': (game.round.canvasHeight ?? 600) < 900,
                }"
            >
                <div
                    v-if="!phone && artist"
                    class="drawing-artist"
                    :class="{ admiring: game.phase === 'reveal' }"
                    aria-hidden="true"
                >
                    <div class="drawing-figure">
                        <PlummoAvatar
                            :label="artist.name"
                            :color="artist.color"
                            :accessories="costume"
                            :motion="
                                game.round.canvas.length ? 'answer' : 'idle'
                            "
                            :motion-key="String(game.round.number)"
                        />
                    </div>
                </div>
                <div
                    class="bonus-canvas"
                    :class="{
                        'bonus-mirrored':
                            !phone && effects.some((e) => e.kind === 'mirror'),
                    }"
                >
                    <DrawingBoard
                        :key="`${game.id}-${game.round.number}-${game.round.revision}`"
                        :strokes="game.round.canvas"
                        :canvas-height="game.round.canvasHeight"
                        :editable="editable"
                        :busy="busy"
                        :color="effectiveColor"
                        :width="width"
                        :giant="effects.some((e) => e.kind === 'giant')"
                        :clumsy="effects.some((e) => e.kind === 'clumsy')"
                        :tool="tool"
                        :send="(values) => sendDrawingAction('stroke', values)"
                        @pending="pending = $event"
                    />
                    <BonusEffects
                        :effects="
                            phone
                                ? effects.filter(
                                      (effect) => effect.kind !== 'bolt',
                                  )
                                : effects
                        "
                        :room="room"
                        canvas
                    />
                </div>
                <aside v-if="!phone" class="drawing-guesses" aria-live="polite">
                    <h2>{{ t('drawing_guesses') }}</h2>
                    <p
                        v-if="!game.round.guesses?.length"
                        class="drawing-guesses-empty"
                    >
                        {{ t('drawing_guesses_empty') }}
                    </p>
                    <div
                        v-for="(item, index) in game.round.guesses?.slice(-6)"
                        :key="`${game.round.number}-${index}-${item.text}`"
                        class="drawing-guess"
                        :class="{ found: item.found }"
                    >
                        <PlummoAvatar
                            :color="
                                room.players.find((p) => p.id === item.playerId)
                                    ?.color
                            "
                            :accessories="
                                room.players.find((p) => p.id === item.playerId)
                                    ?.accessories
                            "
                        />
                        <div>
                            <small>{{
                                room.players.find((p) => p.id === item.playerId)
                                    ?.name
                            }}</small
                            ><strong>{{
                                item.found ? t('drawing_found') : item.text
                            }}</strong>
                        </div>
                    </div>
                </aside>
            </div>
            <div v-if="editable" class="drawing-tools drawing-toolbar">
                <button
                    v-for="(value, i) in [black, paint ? pink : selected]"
                    :key="i"
                    v-button-shape
                    type="button"
                    :aria-pressed="tool === 'brush' && effectiveColor === value"
                    :aria-label="t('drawing_color', { number: i + 1 })"
                    @click="ink(value)"
                >
                    <i :style="{ background: value }" />
                </button>
                <button
                    v-button-shape
                    type="button"
                    data-drawing-settings
                    :aria-label="t('drawing_settings')"
                    @click="settingsOpen = true"
                >
                    <Palette />
                </button>
                <button
                    v-button-shape
                    type="button"
                    data-drawing-tool="erase"
                    :aria-pressed="tool === 'erase'"
                    :aria-label="t('drawing_tool_erase')"
                    @click="tool = 'erase'"
                >
                    <Eraser />
                </button>
                <button
                    v-button-shape
                    type="button"
                    :aria-label="t('drawing_undo')"
                    :disabled="busy || pending || !game.round.canvas.length"
                    @click="sendDrawingAction('undo', {})"
                >
                    <Undo2 aria-hidden="true" />
                </button>
            </div>
            <Drawer v-if="editable" v-model:open="settingsOpen"
                ><DrawerContent class="game-drawer drawing-settings-drawer">
                    <div class="flex items-center justify-between gap-2">
                        <DrawerTitle>{{ t('drawing_settings') }}</DrawerTitle>
                        <span
                            v-if="seconds !== undefined"
                            role="timer"
                            class="shrink-0 rounded-full bg-primary px-3 py-1 font-bold text-primary-foreground tabular-nums"
                            >{{ seconds
                            }}<template v-if="typeof seconds === 'number'">
                                s</template
                            ></span
                        >
                    </div>
                    <DrawerDescription class="sr-only">{{
                        t('drawing_settings_hint')
                    }}</DrawerDescription>
                    <div class="drawing-palette">
                        <button
                            v-for="(value, index) in paint
                                ? [black, pink]
                                : palette"
                            :key="value"
                            v-button-shape
                            type="button"
                            :aria-label="
                                t('drawing_color', { number: index + 1 })
                            "
                            :aria-pressed="effectiveColor === value"
                            :data-drawing-color="value"
                            :style="{
                                backgroundColor: value,
                                color: value === black ? '#fff9e6' : '#20132e',
                            }"
                            @click="ink(value)"
                        >
                            <Check
                                v-if="effectiveColor === value"
                                aria-hidden="true"
                            />
                        </button>
                    </div>
                    <div
                        class="widths"
                        role="group"
                        :aria-label="t('drawing_width')"
                    >
                        <button
                            v-for="w in [2, 4, 8, 12]"
                            :key="w"
                            v-button-shape
                            type="button"
                            :aria-label="t('drawing_width') + ' ' + w"
                            :aria-pressed="width === w"
                            @click="width = w"
                        >
                            <i :style="{ width: w * 2 + 3 + 'px' }" />
                        </button>
                    </div>
                    <div class="drawing-actions">
                        <Button
                            variant="outline"
                            data-drawing-tool="fill"
                            :aria-pressed="tool === 'fill'"
                            @click="tool = tool === 'fill' ? 'brush' : 'fill'"
                            ><PaintBucket />{{ t('drawing_tool_fill') }}</Button
                        >
                        <Button
                            variant="outline"
                            :disabled="
                                busy || pending || !game.round.canvas.length
                            "
                            @click="sendDrawingAction('clear', {})"
                            >{{ t('drawing_clear') }}</Button
                        >
                    </div>
                    <DrawerClose as-child
                        ><Button>{{ ti('close') }}</Button></DrawerClose
                    >
                </DrawerContent></Drawer
            >
            <section
                v-if="
                    phone &&
                    !game.me?.word &&
                    !game.round.word &&
                    (canGuess || game.me?.found)
                "
                class="guess-sheet"
            >
                <img class="guess-tv" src="../assets/guess-tv.svg" alt="" />
                <div class="guess-paper">
                    <h1 v-if="canGuess">{{ t('guess_tv') }}</h1>
                    <p v-else role="status" class="guess-won">
                        {{
                            t('drawing_found_points', {
                                count: game.me?.points ?? 0,
                            })
                        }}
                    </p>
                    <div class="drawing-progress guessing-progress">
                        <span v-if="solved.count" role="status"
                            ><Check aria-hidden="true" class="inline size-4" />
                            {{ solvedText }}</span
                        >
                    </div>
                    <form v-if="canGuess" @submit.prevent="submit">
                        <input
                            id="drawing-guess"
                            ref="guessInput"
                            v-model="guess"
                            type="text"
                            enterkeyhint="send"
                            maxlength="150"
                            required
                            autocomplete="off"
                            :aria-label="t('drawing_guess')"
                            :placeholder="t('guess_placeholder')"
                        />
                        <Button
                            type="submit"
                            :disabled="
                                busy || connected === false || !guess.trim()
                            "
                            >{{ t('drawing_submit')
                            }}<SendHorizontal aria-hidden="true"
                        /></Button>
                        <div class="guess-feedback">
                            <p role="status" class="min-w-0">
                                <strong v-if="lastGuess && game.me?.near">{{
                                    t('drawing_near')
                                }}</strong>
                                <span v-if="lastGuess" class="block truncate">{{
                                    t('drawing_guess_sent', {
                                        guess: lastGuess,
                                    })
                                }}</span>
                            </p>
                        </div>
                    </form>
                </div>
            </section>
            <p
                v-if="
                    phone &&
                    !game.me?.eligible &&
                    !game.me?.word &&
                    !game.round.word
                "
                class="mt-4"
            >
                {{ t('drawing_next') }}
            </p>
            <Button
                v-if="phone && game.me?.canSkip"
                class="mt-5"
                :disabled="busy || game.me.votedSkip"
                @click="sendDrawingAction('skip', {})"
                >{{
                    t(game.me.votedSkip ? 'drawing_skip_saved' : 'drawing_skip')
                }}</Button
            >
            <p
                v-if="phone && game.round.word"
                role="status"
                class="text-sm font-bold wrap-anywhere"
            >
                <span v-if="solved.names" class="block">{{
                    t('drawing_solvers', { names: solved.names })
                }}</span>
                {{ t('drawing_points', { count: game.me?.points ?? 0 }) }}
            </p>
        </template>
    </div>
</template>

<style scoped>
.drawing-progress > span:first-child {
    white-space: normal;
    overflow-wrap: anywhere;
}
.drawing-progress [role='status'] {
    white-space: normal;
    overflow-wrap: anywhere;
}
.stroke-sample {
    display: grid;
    place-items: center;
    width: 44px;
    height: 32px;
    border-radius: 8px;
    background: #e2dbf0;
}
.stroke-sample > span {
    width: 75%;
    border-radius: 8px;
}

.drawing-actions {
    display: grid;
    grid-template-columns: 2fr 3fr;
    gap: 8px;
}
.drawing-actions button {
    padding: 4px;
}
.drawing-settings-drawer button {
    margin-bottom: 0;
}
.drawing-settings-drawer [data-slot='drawer-title'] {
    font-size: clamp(18px, 5vw, 25px);
}
@media (orientation: landscape) and (max-height: 450px) {
    .game-drawer.drawing-settings-drawer .drawing-palette {
        grid-template-columns: repeat(8, 1fr);
        grid-column: 1/-1;
    }
    .drawing-settings-drawer .widths {
        grid-column: 1/-1;
    }
    .drawing-settings-drawer > div:has([data-slot='drawer-title']) {
        grid-column: 1/-1;
    }
}
.drawing-settings-drawer .drawing-palette,
.widths {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
}
.drawing-settings-drawer .drawing-palette button,
.widths button {
    display: grid;
    place-items: center;
    min-height: 44px;
    width: 100%;
    height: clamp(44px, 7vh, 62px);
    border: 2px solid #211234;
    border-radius: var(--button-radius);
    box-shadow: 0 3px #211234;
}
.widths button {
    background: var(--paper);
    color: #281739;
}
.widths button[aria-pressed='true'] {
    background: #ffdf60;
}
.widths i,
.drawing-toolbar i {
    border-radius: 50%;
    aspect-ratio: 1;
    background: currentColor;
}
.drawing-toolbar i {
    width: 24px;
    border: 2px solid #211234;
}
.drawing-toolbar > button {
    background: #fff6de;
    color: #281739;
    border-radius: var(--button-radius);
    box-shadow: 0 4px #160e24;
}
.drawing-toolbar > button[aria-pressed='true'] {
    background: #ffdf60;
}
.drawing-scene > .drawing-progress {
    order: 3;
    justify-content: center;
}
.drawing-scene > .drawing-progress [role='status'] {
    background: none;
    color: #82e6bb;
}
</style>
