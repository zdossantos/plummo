<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { computed, inject, onUnmounted, ref, watch } from 'vue';
import { Volume2, VolumeX } from '@lucide/vue';
import { useDocumentVisibility } from '@vueuse/core';
import { studioEvent, quietStage } from '@/lib/studio-events';
import { suspenseBeat } from '@/lib/studio';
import PresenterWing from './PresenterWing.vue';
import ScreenPresenter from '@/components/ScreenPresenter.vue';
import { usePresenter } from '@/composables/usePresenter';
import { playAudio } from '@/lib/audio';
import { Soundscape, soundSettings } from '@/lib/soundscape';
import { BonusLaunchTracker } from '@/lib/bonus-launch';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, RoomState } from '@/types/rooms';
const props = defineProps<{
    game: GameState | null;
    room: RoomState | null;
    theatre?: boolean;
    closing: boolean;
    enabled: boolean;
    volume: number;
    closed: boolean;
    serverNow: number;
    connected: boolean;
}>();
const emit = defineEmits<{
    act: [cue: import('@/lib/presenterAct').Act];
    'update:enabled': [value: boolean];
    'update:volume': [value: number];
}>();
const { t } = useTranslations('rooms');
const started = ref(false);
const settings = inject(soundSettings);
const media = settings?.media ?? ref<HTMLAudioElement>();
const blocked = settings?.blocked ?? ref(false);
const {
    line,
    lineId,
    mouth,
    level,
    volume: voiceVolume,
    available,
    unlock,
} = usePresenter(props);
watch(
    line,
    (value) => {
        if (value && !props.game && !props.closing)
            emit('act', { act: 'cheer' });
    },
    { flush: 'post' },
);
const wing = ref<InstanceType<typeof PresenterWing>>();
let sound: Soundscape | undefined;
const launches = new BonusLaunchTracker();
const visibility = useDocumentVisibility();
const quiet = computed(() => quietStage(props));
const blind = computed(
    () =>
        props.game?.type === 'blind_test' &&
        ['answer', 'reveal'].includes(props.game.phase),
);
const audible = computed(
    () =>
        props.enabled &&
        props.volume > 0 &&
        !props.closed &&
        props.connected &&
        !blocked.value &&
        visibility.value === 'visible',
);
function updateVolume() {
    sound?.setVolume(
        audible.value &&
            !['paused', 'resuming'].includes(props.game?.phase ?? '')
            ? props.volume
            : 0,
        !!line.value,
        quiet.value,
    );
}
async function toggle() {
    if (props.enabled && !blocked.value) {
        emit('update:enabled', false);
        return;
    }
    try {
        // Both playback APIs must be invoked inside the click, before any await.
        // Keep this media element for every excerpt: WebKit permission is per element.
        const element = media.value;
        if (!element) return;
        if (!blind.value) {
            element.src = '/audio/plummo-ambiance.mp3';
            element.loop = false;
        }
        element.volume = props.volume;
        const playback = playAudio(element);
        sound ??= new Soundscape();
        const ambiance = sound.start();
        unlock(sound.audioContext);
        await Promise.all([playback, ambiance]);
        if (!blind.value) element.pause();
        started.value = true;
        blocked.value = false;
        emit('update:enabled', true);
        window.dispatchEvent(new Event('plummo-audio-unlocked'));
    } catch {
        if (!blind.value) media.value?.pause();
        blocked.value = true;
    }
}
watch(
    [audible, () => props.volume, () => props.game?.phase, quiet, line],
    updateVolume,
);
let shown = { room: props.room, game: props.game };
watch(
    () => ({
        room: props.room,
        game: props.game,
        closing: props.closing,
        audible: audible.value,
    }),
    (frame, previous) => {
        if (!frame.audible || !previous.audible) {
            shown = frame;
            return;
        }
        // The microphone and excerpt stay live while the panels hide the scene.
        // Announce the latest picture only when the two panels actually meet.
        if (frame.closing) {
            if (!previous.closing) {
                sound?.stopCues();
                void sound?.event('panels');
            }
            return;
        }
        const cue = studioEvent(frame, shown);
        shown = frame;
        if (cue) void sound?.event(cue);
    },
    { flush: 'post' },
);
watch(
    () => suspenseBeat(props.game, props.serverNow),
    (beat) => {
        if (!beat) sound?.stopCountdown();
        else if (audible.value && !props.closing && !line.value)
            sound?.studio(beat);
    },
);
watch(
    () => [props.game, props.connected] as const,
    () => {
        const fresh = launches.observe(
            props.game,
            props.serverNow,
            props.connected,
        );
        wing.value?.impact(fresh);
        if (audible.value && !quiet.value)
            for (const event of fresh) sound?.prank(event.kind);
    },
    // Let the panels stop outgoing cues before starting the new game's sounds.
    { immediate: true, flush: 'post' },
);
onUnmounted(() => {
    media.value?.pause();
    sound?.close();
});
function pop(
    pan: number,
    trait?: import('@/types/memories').Personality,
    kind?: string,
) {
    if (
        audible.value &&
        !props.closing &&
        !quiet.value &&
        !blind.value &&
        !line.value
    )
        sound?.pop(pan, trait, false, kind);
}
defineExpose({ pop });
</script>
<template>
    <PresenterWing
        v-if="room && !closed"
        ref="wing"
        :theatre="theatre"
        :room="room"
        :game="game"
        :connected="connected"
        :quiet="!line && level !== 'off'"
        @act="emit('act', $event)"
    />
    <audio ref="media" src="/audio/plummo-ambiance.mp3" preload="auto" />
    <div v-if="!closed" class="sound-controls">
        <button
            v-button-shape
            type="button"
            :aria-label="
                t(blocked ? 'audio_retry' : enabled ? 'sound_off' : 'sound_on')
            "
            :aria-pressed="enabled"
            :title="enabled ? t('audio_ready_hint') : undefined"
            @click="toggle"
        >
            <Volume2 v-if="enabled" /><VolumeX v-else />
            <span v-if="blocked || !started">{{
                t(blocked ? 'audio_retry' : 'sound_on')
            }}</span>
        </button>
        <span
            v-if="started && enabled && !game"
            class="sr-only"
            role="status"
            >{{ t('audio_ready_hint') }}</span
        >
        <input
            v-if="started"
            type="range"
            min="0"
            max="1"
            step="0.05"
            :value="volume"
            :aria-label="t('sound_volume')"
            @input="
                emit(
                    'update:volume',
                    Number(($event.target as HTMLInputElement).value),
                )
            "
        />
    </div>
    <ScreenPresenter
        v-if="available && !closed"
        v-model:level="level"
        v-model:volume="voiceVolume"
        :line="line"
        :line-id="lineId"
        :mouth="mouth"
    />
</template>
