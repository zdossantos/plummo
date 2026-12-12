<script setup lang="ts">
import { computed } from 'vue';
import { useTranslations } from '@/composables/useTranslations';
import { awardLine, recapStats } from '@/lib/memories';
import type { RoomState } from '@/types/rooms';
import type { PartyRecap } from '@/types/memories';

const props = defineProps<{ room: RoomState; recap: PartyRecap }>();
const { t } = useTranslations('recap');
const { t: award } = useTranslations('memories');
const duel = computed(() => {
    const pair = props.recap.duel;
    if (!pair) return '';
    const [first, second] = pair.ids.map(
        (id) => props.room.players.find((player) => player.id === id)?.name,
    );
    if (first && second)
        return t('swaps', { first, second, count: pair.changes });
    return '';
});
</script>

<template>
    <section class="rounded-xl bg-[#392263] p-4 text-left text-white">
        <h3 class="font-bold text-lg">{{ t('title') }}</h3>
        <dl class="my-3 grid grid-cols-3 text-center">
            <div
                v-for="key in recapStats"
                :key="key"
                class="flex flex-col-reverse justify-end"
            >
                <dt class="text-xs wrap-anywhere">{{ t(key) }}</dt>
                <dd class="text-2xl font-bold text-[#ffdc7f]">
                    {{ recap[key] }}
                </dd>
            </div>
        </dl>
        <div v-if="duel" class="wrap-anywhere text-sm">
            <strong class="text-[#ffdc7f]">{{ t('duel') }}</strong>
            <p>{{ duel }}</p>
        </div>
        <div
            v-for="prize in room.memories?.awards"
            :key="prize.kind"
            class="mt-2 wrap-anywhere text-sm"
        >
            <strong class="text-[#ffdc7f]">{{ award(prize.kind) }}</strong>
            <p>{{ awardLine(prize, room.players, award) }}</p>
        </div>
    </section>
</template>
