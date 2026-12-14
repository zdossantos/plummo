<script setup lang="ts">
import { useCast } from '@/composables/useCast';
import type { Personality } from '@/types/memories';
import CastInk from './CastInk.vue';
import CastLink from './CastLink.vue';
import catalog from '../../../public/plummo/catalog.json';
import { ready } from '@/lib/theatre';
import { ovation } from '@/lib/roomEnergy';
import { computed, onUnmounted, ref, watch } from 'vue';
import BonusReception from '@/components/BonusReception.vue';
import GamePlummoAvatar from '@/components/GamePlummoAvatar.vue';
import { PlummoSnapshotBaseline } from '@/lib/plummo-motion';
import { roundCelebration } from '@/lib/celebration';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    serverNow: number;
    connected: boolean;
}>();
const emit = defineEmits<{
    pop: [pan: number, trait: Personality | undefined, kind: string];
}>();
const { members, scene, presenter } = useCast(props, (pan, trait, kind) =>
    emit('pop', pan, trait, kind),
);
defineExpose({ presenter });
const { t } = useTranslations('rooms');
const desks = computed(
    () =>
        props.game &&
        ['quiz', 'blind_test'].includes(props.game.type) &&
        ['answer', 'reveal'].includes(props.game.phase),
);
// Keep both ends and a unique seat even when eight similar names share the stage.
const segments =
    Intl.Segmenter &&
    new Intl.Segmenter(undefined, { granularity: 'grapheme' });
function deskName(name: string, index: number) {
    const letters = segments
        ? Array.from(segments.segment(name), (part) => part.segment)
        : Array.from(name);
    return (
        index +
        1 +
        ' · ' +
        (letters.length > 8
            ? letters.slice(0, 4).join('') + '…' + letters.slice(-2).join('')
            : name)
    );
}
function response(id: number) {
    const g = props.game;
    if (
        !g ||
        g.phase !== 'reveal' ||
        (g.type !== 'quiz' && g.type !== 'blind_test')
    )
        return;
    const index = g.round.answers?.[id];
    if (
        index === undefined ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= g.round.choices.length
    )
        return;
    return String.fromCharCode(65 + index);
}
const cheer = computed(() =>
    !props.game || ['results', 'reveal'].includes(props.game.phase)
        ? ovation(
              props.room.players
                  .filter((p) => p.status === 'connected')
                  .map((p) => p.chat),
              props.serverNow,
          )
        : null,
);
const best = computed(() => {
    const { game, room } = props;
    if (
        game?.phase !== 'results' ||
        game.type === 'chain' ||
        room.party?.mode === 'coop'
    )
        return null;
    return Math.max(...room.ranking.map((p) => game.scores[p.id] ?? -Infinity));
});
const gains = ref<Record<number, number>>({});
let lastCelebrated = '';
const baseline = new PlummoSnapshotBaseline();
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
    [() => props.game, () => props.connected],
    ([game, connected]) => {
        const state = baseline.observe(game, connected);
        if (state === 'waiting' || !game) {
            gains.value = {};
            clearTimeout(timer);
            return;
        }
        if (state === 'baseline') {
            lastCelebrated =
                game.phase === 'reveal'
                    ? `${game.id}:${game.round.number}`
                    : '';
            return;
        }
        const celebration = roundCelebration(game, lastCelebrated);
        if (!celebration) return;
        lastCelebrated = celebration.key;
        gains.value = celebration.gains;
        clearTimeout(timer);
        timer = setTimeout(() => {
            gains.value = {};
        }, 2400);
    },
    { immediate: true },
);
onUnmounted(() => clearTimeout(timer));
</script>
<template>
    <section
        class="player-cast"
        :class="{
            'cast-summary':
                game &&
                ['connection', 'social', 'impostor'].includes(game.type) &&
                !['results', 'paused', 'resuming'].includes(game.phase),
        }"
        :aria-label="t('players')"
        data-testid="player-dock"
    >
        <article
            v-for="(player, index) in room.players"
            :key="player.id"
            :data-dock-player="player.id"
            :data-act="members.get(player.id)?.act"
            :data-costume="members.get(player.id)?.costume"
            :data-stage-phase="game?.phase"
            :data-desk="
                desks || room.party?.duel?.pair.includes(player.id) || undefined
            "
            :data-flap="response(player.id)"
            :data-duelist="
                room.party?.duel?.pair.includes(player.id) || undefined
            "
            :style="{
                '--seat': index,
                '--look': members.get(player.id)?.facing ?? 0,
                '--plume': catalog.colors.find((c) => c.id === player.color)
                    ?.light,
            }"
            :data-ready="(!game && ready(room, player)) || undefined"
            :data-winner="
                (best !== null && game?.scores[player.id] === best) || undefined
            "
            :data-offline="player.status === 'disconnected' || undefined"
            class="player-character"
            :class="{
                'group-cheer':
                    cheer &&
                    player.chat?.message === cheer &&
                    player.chat.expiresAt > serverNow,
            }"
        >
            <p
                v-if="player.chat && player.chat.expiresAt > serverNow"
                data-testid="chat-bubble"
                class="chat-bubble rounded-2xl bg-white px-2 py-2 leading-tight break-words"
                :aria-label="t('chat_from', { name: player.name })"
            >
                {{ player.chat.message }}
            </p>
            <p class="player-name" :title="player.name">
                {{ desks ? deskName(player.name, index) : player.name
                }}<span v-if="player.id === room.chiefId" class="text-primary">
                    ♛</span
                >
            </p>
            <p
                v-if="
                    !player.score &&
                    !game &&
                    !room.party &&
                    player.id === room.chiefId &&
                    player.status === 'connected'
                "
                class="player-score"
            >
                {{ t('screen_chief') }}
            </p>
            <p
                v-else-if="
                    !player.score &&
                    !game &&
                    !room.party &&
                    room.gameSetup &&
                    player.id !== room.chiefId &&
                    player.status === 'connected'
                "
                class="player-score"
            >
                {{ t(player.ready ? 'ready_yes' : 'ready_waiting') }}
            </p>
            <p v-else :key="player.score" class="player-score">
                {{ player.score }} {{ t('score') }}
            </p>
            <p v-if="player.status === 'disconnected'" class="text-[10px]">
                {{ t('disconnected') }}
            </p>
            <div class="relative">
                <BonusReception
                    :game="game"
                    :recipient-id="player.id"
                    :server-now="serverNow"
                    :connected="connected"
                />
                <GamePlummoAvatar
                    class="relative z-10 cast-star"
                    :face="members.get(player.id)?.face"
                    :gear="members.get(player.id)?.gear"
                    :directed="!!members.get(player.id)?.act"
                    :game="game"
                    :player="player"
                    :personality="room.memories?.personalities?.[player.id]"
                    :connected="connected"
                    ><CastInk
                        :costume="members.get(player.id)?.costume"
                        :letter="response(player.id)"
                        :blocked="members.get(player.id)?.blocked"
                        :act="members.get(player.id)?.act"
                        :crown="members.get(player.id)?.crown"
                /></GamePlummoAvatar>
                <p
                    v-if="gains[player.id]"
                    class="points-rise absolute -top-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-primary px-2 py-1 text-sm font-black whitespace-nowrap text-primary-foreground"
                    role="status"
                >
                    +{{ gains[player.id] }} {{ t('score') }}
                </p>
            </div>
        </article>
        <CastLink
            v-if="
                scene?.target &&
                [
                    'pass',
                    'link',
                    'five',
                    'buddies',
                    'love',
                    'overtake',
                ].includes(scene.kind)
            "
            :scene="scene"
        />
    </section>
</template>
<style scoped>
.chat-bubble {
    animation: bubble-in 0.18s ease-out;
}
.points-rise {
    animation: points-rise 2.4s ease-out;
}
@keyframes bubble-in {
    from {
        opacity: 0;
        transform: translateY(4px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}
@keyframes points-rise {
    0% {
        opacity: 0;
        margin-top: 8px;
    }
    20%,
    80% {
        opacity: 1;
    }
    100% {
        opacity: 0;
        margin-top: -14px;
    }
}
@media (prefers-reduced-motion: reduce) {
    .chat-bubble,
    .points-rise {
        animation: none;
    }
}
.group-cheer .chat-bubble {
    font-size: 1.75rem;
    box-shadow:
        0 0 0 4px #ffc844,
        0 6px 24px #ffae46aa;
}
@media (prefers-reduced-motion: no-preference) {
    .group-cheer .chat-bubble {
        animation: cheer 0.4s ease-in-out 4 alternate;
    }
    @keyframes cheer {
        to {
            translate: 0 -10px;
            rotate: 7deg;
        }
    }
}
</style>
