<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { helpfulBonus } from '@/lib/bonuses';
import RoomDrawer from '@/components/RoomDrawer.vue';
import BonusIcon from '@/components/BonusIcon.vue';
import { useTranslations } from '@/composables/useTranslations';
import type { BonusEffect, RoomState } from '@/types/rooms';
const props = defineProps<{
    effects: BonusEffect[];
    room: RoomState;
    canvas?: boolean;
    dock?: boolean;
    now?: number;
}>();
const { t } = useTranslations('rooms');
const has = (kind: string) => props.effects.some((e) => e.kind === kind);
const visitor = computed(() =>
    props.effects.find((e) =>
        ['squatter', 'photobomb', 'singer', 'strike'].includes(e.kind),
    ),
);
const actor = computed(() =>
    props.room.players.find((p) => p.id === visitor.value?.actorId),
);
const popped = ref(new Set<number>());
watch(
    () => props.effects.find((e) => e.kind === 'bubbles')?.id,
    () => {
        popped.value = new Set();
    },
);
const details = ref(false);
const visibleEffects = computed(() =>
    props.effects
        .slice()
        .reverse()
        .sort(
            (a, b) =>
                Number(helpfulBonus(a.kind)) - Number(helpfulBonus(b.kind)),
        )
        .slice(0, 2),
);
watch(
    () => props.effects.length,
    (count) => {
        if (!count) details.value = false;
    },
);
const labels = computed(() =>
    props.effects
        .filter(
            (e) =>
                ![
                    'squatter',
                    'photobomb',
                    'stamp',
                    'bubbles',
                    'bolt',
                    'scratch',
                    'speed',
                    'singer',
                    'mirror',
                ].includes(e.kind),
        )
        .slice(0, 3),
);
function remaining(e: BonusEffect) {
    return e.expiresAt === null
        ? null
        : Math.max(
              0,
              Math.ceil(e.expiresAt - (props.now ?? Date.now() / 1000)),
          );
}
</script>
<template>
    <div
        v-if="has('bolt')"
        class="bonus-blackout"
        :class="{ 'bonus-blackout-canvas': canvas }"
        aria-hidden="true"
    >
        <BonusIcon kind="bolt" />
    </div>
    <div
        v-if="!canvas && visitor && actor"
        :key="visitor.id"
        :class="[
            'bonus-visitor',
            'bonus-visitor-' + visitor.kind,
            { 'bonus-squatter': visitor.kind === 'squatter' },
        ]"
        aria-hidden="true"
    >
        <PlummoAvatar
            :color="actor.color"
            :accessories="actor.accessories"
            motion="hello"
            :motion-key="visitor.id"
        />
        <span v-if="visitor.kind === 'photobomb'" class="bonus-photo-flash"
            >✦</span
        >
        <span v-if="visitor.kind === 'singer'" class="bonus-music-notes"
            >♪ ♫</span
        >
    </div>
    <div v-if="canvas && has('stamp')" class="bonus-stamp" aria-hidden="true">
        <svg viewBox="0 0 100 100">
            <circle
                cx="50"
                cy="50"
                r="43"
                fill="#fff1ba"
                stroke="currentColor"
                stroke-width="4"
                stroke-dasharray="5 3"
            />
            <path
                d="M30 58 Q50 78 70 58 M32 40h1 M66 40h1"
                fill="none"
                stroke="currentColor"
                stroke-width="7"
                stroke-linecap="round"
            />
        </svg>
    </div>
    <div v-if="!canvas && has('bubbles')" class="bonus-bubbles">
        <template v-for="n in 6" :key="n"
            ><button
                v-if="!popped.has(n)"
                type="button"
                :style="{ '--bubble-n': n }"
                :aria-label="t('bonus_pop')"
                @click="popped.add(n)"
            >
                <span aria-hidden="true" /></button
            ><span
                v-else
                class="bonus-bubble-pop"
                :style="{ '--bubble-n': n }"
                aria-hidden="true"
                >✦</span
            ></template
        >
    </div>
    <Teleport
        v-if="dock && effects.length && !canvas"
        defer
        to=".phone-feedback"
    >
        <button
            class="active-effect"
            aria-haspopup="dialog"
            :aria-expanded="details"
            type="button"
            @mousedown.prevent
            @click="details = true"
        >
            <span
                v-for="effect in visibleEffects"
                :key="effect.id"
                class="effect-line"
                :class="{ helpful: helpfulBonus(effect.kind) }"
            >
                <BonusIcon :kind="effect.kind" />
                <b>{{
                    room.players.find((p) => p.id === effect.actorId)?.name
                }}</b>
                <span>{{ t('bonus_action_' + effect.kind) }}</span>
                <time v-if="remaining(effect) !== null"
                    >{{ remaining(effect) }}s</time
                >
            </span>
            <sup v-if="effects.length > 2">+{{ effects.length - 2 }}</sup>
        </button>
        <RoomDrawer
            v-model:open="details"
            :title="t('bonus_active')"
            :description="t('bonus_active')"
            hidden-description
        >
            <div v-for="effect in effects" :key="effect.id" class="bonus-guide">
                <BonusIcon :kind="effect.kind" />
                <div>
                    <strong
                        >{{ t('bonus_' + effect.kind) }} ·
                        {{
                            room.players.find((p) => p.id === effect.actorId)
                                ?.name
                        }}</strong
                    >
                    <p>
                        {{ t('bonus_action_' + effect.kind) }}
                        <template v-if="remaining(effect) !== null"
                            >· {{ remaining(effect) }}s</template
                        >
                    </p>
                </div>
            </div>
        </RoomDrawer>
    </Teleport>
    <div
        v-if="!dock && !canvas && labels.length"
        class="bonus-effect-ribbon"
        role="status"
        aria-live="polite"
    >
        <span
            v-for="effect in labels"
            :key="effect.id"
            :class="['bonus-effect-token', 'bonus-token-' + effect.kind]"
        >
            <BonusIcon :kind="effect.kind" /><small>{{
                t('bonus_' + effect.kind)
            }}</small
            ><b v-if="remaining(effect) !== null">{{ remaining(effect) }}</b>
        </span>
    </div>
</template>
