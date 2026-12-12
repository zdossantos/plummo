<script setup lang="ts">
import { computed, ref, onUnmounted, watch } from 'vue';
import {
    Clapperboard,
    Music,
    Palette,
    Cable,
    Speech,
    Brain,
    Scale,
    Drama,
    MessageCircle,
    Users,
    Heart,
    Glasses,
    Pencil,
    Gamepad2,
} from '@lucide/vue';
import type { RoomState, GameState } from '@/types/rooms';
import { useStudio } from '@/composables/useStudio';
import { useTranslations } from '@/composables/useTranslations';
const props = defineProps<{
    room: RoomState;
    game: GameState | null;
    connected: boolean;
}>();
const { t } = useTranslations('studio');
const { t: party } = useTranslations('party');
const icons = {
    quiz: Brain,
    confession: Speech,
    connection: Cable,
    blind_test: Music,
    drawing: Palette,
    phrase: MessageCircle,
    tribunal: Scale,
    bluff: Drama,
    social: Users,
    affinity: Heart,
    impostor: Glasses,
    chain: Pencil,
    mini_games: Gamepad2,
};
const scene = ref<'opening' | 'game'>();
const icon = computed(() =>
    scene.value === 'game' && props.game
        ? icons[props.game.type]
        : Clapperboard,
);
let timer: ReturnType<typeof setTimeout>;
function clear() {
    clearTimeout(timer);
    scene.value = undefined;
}
watch(
    () =>
        [
            props.connected,
            props.game?.id,
            props.game?.phase,
            props.room.party?.phase,
        ] as const,
    (_, prev) => {
        if (
            !props.connected ||
            prev[1] !== props.game?.id ||
            prev[2] !== props.game?.phase ||
            prev[3] !== props.room.party?.phase
        )
            clear();
    },
);
useStudio(props, (cue) => {
    if (cue !== 'opening' && cue !== 'game') return;
    clear();
    scene.value = cue;
    timer = setTimeout(clear, cue === 'opening' ? 2200 : 1350);
});
onUnmounted(clear);
</script>
<template>
    <div
        v-if="scene"
        class="studio-ident"
        :class="scene"
        :data-mode="game?.type"
        aria-hidden="true"
    >
        <component :is="icon" />
        <div>
            <small>{{ t(scene) }}</small>
            <strong>{{
                party(
                    scene === 'opening'
                        ? room.party?.mode === 'coop'
                            ? 'coop'
                            : 'title'
                        : 'games.' + game?.type,
                )
            }}</strong>
        </div>
    </div>
</template>
<style scoped>
.studio-ident {
    pointer-events: none;
    position: fixed;
    z-index: 25;
    top: 1.2vh;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.8em;
    padding: 0.5em 1.4em 0.5em 0.7em;
    border-radius: 1.5em;
    background: #271c4b;
    color: white;
    box-shadow:
        0 0.22em 0 #f4a24e,
        0 0.5em 1.4em #160e3540;
    font-size: clamp(0.85rem, 1.9vmin, 1.5rem);
    width: max-content;
    max-width: 65vw;
    line-height: 1.1;
}
.opening {
    top: 40%;
    font-size: clamp(1rem, 3vmin, 2.4rem);
    background: linear-gradient(115deg, #442689, #271c4b);
}
svg {
    background: #ffe287;
    color: #271c4b;
    padding: 0.5em;
    width: 2.8em;
    height: 2.8em;
    border-radius: 50%;
    flex: none;
}
small {
    display: block;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: #ffe287;
    font-size: 0.62em;
    font-weight: 800;
    margin-bottom: 0.3em;
}
strong {
    font-weight: 900;
}
@media (prefers-reduced-motion: no-preference) {
    .studio-ident {
        animation: ident 1.35s both;
    }
    .opening {
        animation-duration: 2.2s;
    }
    svg {
        animation: spin 0.52s ease-out;
    }
}
@keyframes ident {
    0%,
    100% {
        opacity: 0;
        transform: translate(-50%, -20%) scale(0.8);
    }
    15%,
    84% {
        opacity: 1;
        transform: translate(-50%, 0) scale(1);
    }
}
@keyframes spin {
    from {
        transform: rotate(-60deg) scale(0.5);
    }
}
</style>
