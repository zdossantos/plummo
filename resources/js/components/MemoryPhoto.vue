<script setup lang="ts">
import { computed, ref } from 'vue';
import { Download, Share2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { photoSeats, recapStats } from '@/lib/memories';
import { useTranslations } from '@/composables/useTranslations';
import type { RoomState } from '@/types/rooms';
const props = defineProps<{ room: RoomState }>();
const { t } = useTranslations('memories');
const { t: label } = useTranslations('recap');
const recap = computed(() => props.room.memories?.recap);
const shareFailed = ref(false);
const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function';
const portrait = ref<SVGSVGElement>();
const names = ref(false);
const cast = computed(() => {
    const players = props.room.players.filter((p) => p.status !== 'left');
    const seats = photoSeats(players.length, !!recap.value);
    return players.map((player, i) => ({
        ...seats[i],
        player,
        titles: (props.room.memories?.awards ?? [])
            .filter((prize) => prize.ids.includes(player.id))
            .map((prize) => t(prize.kind)),
        tilt: { shy: -6, joker: 10, star: 4, classic: i % 2 ? 5 : -5 }[
            props.room.memories?.personalities?.[player.id] ?? 'classic'
        ],
    }));
});
async function save(share = false) {
    shareFailed.value = false;
    if (!portrait.value) return;
    const xml = new XMLSerializer().serializeToString(portrait.value);
    const image = new Image();
    const link = document.createElement('a');
    link.download = 'Plummo.svg';
    link.href = image.src =
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    try {
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 900;
        const context = canvas.getContext('2d');
        if (context) {
            context.drawImage(image, 0, 0);
            if (share) {
                const blob = await new Promise<Blob | null>((resolve) =>
                    canvas.toBlob(resolve, 'image/png'),
                );
                if (
                    !portrait.value ||
                    new XMLSerializer().serializeToString(portrait.value) !==
                        xml
                )
                    return;
                if (blob) {
                    const files = [
                        new File([blob], 'Plummo.png', { type: 'image/png' }),
                    ];
                    if (navigator.canShare({ files })) {
                        await navigator.share({ files });
                        return;
                    }
                }
            } else {
                link.href = canvas.toDataURL('image/png');
                link.download = 'Plummo.png';
            }
        }
    } catch (error) {
        if (
            share &&
            error instanceof DOMException &&
            error.name === 'AbortError'
        )
            return;
        /* The same standalone SVG remains available if rasterisation fails. */
    }
    if (share) {
        shareFailed.value = true;
        return;
    }
    if (
        portrait.value &&
        new XMLSerializer().serializeToString(portrait.value) === xml
    )
        link.click();
}
</script>
<template>
    <svg
        ref="portrait"
        xmlns="http://www.w3.org/2000/svg"
        width="1200"
        height="900"
        viewBox="0 0 1200 900"
        class="w-full h-auto rounded-xl"
        role="img"
        :aria-label="t('photo')"
        font-family="sans-serif"
        text-anchor="middle"
        font-weight="bold"
    >
        <rect width="1200" height="900" rx="50" fill="#392263" />
        <rect
            x="14"
            y="14"
            width="1172"
            height="872"
            rx="40"
            fill="none"
            stroke="#ffdc7f"
            stroke-width="4"
        />
        <text x="600" y="94" fill="#ffdc7f" font-size="54">
            {{ t('photo') }}
        </text>
        <path
            v-for="i in 8"
            :key="i"
            :transform="
                'translate(' +
                (i <= 4 ? 47 + i * 50 : 695 + i * 50) +
                ' ' +
                (i % 2 ? 53 : 90) +
                ')'
            "
            fill="#ffdc7f"
            d="M0 -15 Q2 -2 14 0 Q2 2 0 15 Q-2 2 -14 0 Q-2 -2 0 -15Z"
        />
        <g
            v-for="{ x, y, player, tilt, titles } in cast"
            :key="player.id"
            :transform="
                'translate(' + x + ' ' + y + ')' + (recap ? ' scale(0.9)' : '')
            "
        >
            <circle r="109" cy="-23" fill="#593b8e" />
            <g :transform="'rotate(' + tilt + ')'">
                <PlummoAvatar
                    still
                    x="-125"
                    y="-155"
                    width="250"
                    height="250"
                    :color="player.color"
                    :accessories="player.accessories"
                />
            </g>
            <text
                v-if="names"
                y="112"
                fill="white"
                :font-size="Math.min(28, 370 / player.name.length)"
            >
                {{ player.name }}
            </text>
            <text
                v-for="(title, i) in titles"
                :key="title"
                :y="(names ? 140 : 112) + i * 25"
                fill="#ffdc7f"
                font-size="20"
            >
                {{ title }}
            </text>
        </g>
        <g v-if="recap" fill="#ffdc7f" font-size="29">
            <text
                v-for="(key, index) in recapStats"
                :key="key"
                :x="200 + index * 380"
                y="846"
            >
                {{ label(key) }} · {{ recap[key] }}
            </text>
        </g>
    </svg>
    <label class="flex items-center justify-center gap-2 text-sm"
        ><input v-model="names" type="checkbox" />{{ t('names') }}</label
    >
    <Button @click="save()"><Download />{{ t('download') }}</Button>
    <Button v-if="canShare && recap" variant="outline" @click="save(true)">
        <Share2 />{{ label('share') }}
    </Button>
    <p v-if="shareFailed" role="status">{{ label('error') }}</p>
</template>
