<script setup lang="ts">
import { computed, ref } from 'vue';
import { Download, Trophy } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { savePortrait } from '@/lib/savePortrait';
import type { PersonalAward } from '@/types/memories';
import type { PartyState, Player } from '@/types/rooms';
const props = defineProps<{
    me: Player;
    result: PersonalAward;
    rank: number;
    total: number;
    party: PartyState;
}>();
const { t } = useTranslations('party');
const { t: award } = useTranslations('memories');
const portrait = ref<SVGSVGElement>();
const open = ref(false);
const failed = ref(false);
const selected = ref('');
function label(kind: string) {
    return ['majority', 'climb', 'bluff'].includes(kind)
        ? award(kind)
        : t('poll.' + kind);
}
const current = computed(() =>
    props.result.titles.includes(selected.value)
        ? selected.value
        : props.result.title,
);
const title = computed(() => label(current.value));
const stats = computed(() =>
    [
        { key: 'wins', value: props.result.wins },
        { key: 'seconds', value: props.result.seconds },
        { key: 'run', value: props.result.streak },
        { key: 'oraclePoints', value: props.party.oracle?.[props.me.id] ?? 0 },
        { key: 'duelPoints', value: props.party.duelStars?.[props.me.id] ?? 0 },
    ].filter((stat) => stat.value > 0),
);
function save() {
    return savePortrait(portrait, failed, false, 'Plummo-story');
}
</script>
<template>
    <Button
        variant="outline"
        data-testid="personal-card"
        :aria-expanded="open"
        @click="open = !open"
        ><Trophy />{{ t('poll.card') }} · {{ title }}</Button
    >
    <template v-if="open">
        <div
            v-if="result.titles.length > 1"
            class="titles"
            role="group"
            :aria-label="t('poll.choose')"
        >
            <Button
                v-for="kind in result.titles"
                :key="kind"
                :aria-pressed="current === kind"
                :variant="current === kind ? 'default' : 'outline'"
                @click="selected = kind"
            >
                {{ label(kind) }}
            </Button>
        </div>
        <svg
            ref="portrait"
            data-testid="card-preview"
            xmlns="http://www.w3.org/2000/svg"
            width="1080"
            height="1920"
            viewBox="0 0 1080 1920"
            class="portrait"
            role="img"
            :aria-label="t('poll.card')"
            font-family="sans-serif"
            font-weight="bold"
            text-anchor="middle"
            fill="#fffaf4"
        >
            <rect width="1080" height="1920" fill="#362058" />
            <path d="M0 0H1080V960Q540 1140 0 960Z" fill="#56348b" />
            <circle cx="540" cy="544" r="345" fill="#ffe79b" />
            <path
                v-for="(xy, i) in ['142 285', '930 754', '130 780', '890 270']"
                :key="i"
                :transform="'translate(' + xy + ')'"
                d="M0 -50Q6 -4 42 0Q5 5 0 50Q-7 3 -42 0Q-6 -6 0 -50Z"
                fill="#c6ffdb"
            />
            <text x="540" y="130" font-size="54" letter-spacing="12">
                PLUMMO
            </text>
            <PlummoAvatar
                still
                x="159"
                y="142"
                width="762"
                height="762"
                :color="me.color"
                :accessories="me.accessories"
            />
            <text
                x="540"
                y="989"
                :font-size="Math.min(96, 920 / me.name.length)"
            >
                {{ me.name }}
            </text>
            <text x="540" y="1180" font-size="80" fill="#ffdc7f">
                {{ t('poll.rank', { rank, total }) }}
            </text>
            <text x="540" y="1270" font-size="60">
                {{ t('poll.score', { points: party.scores[me.id] }) }}
            </text>
            <g
                v-for="(stat, i) in stats"
                :key="stat.key"
                :transform="
                    'translate(0 ' +
                    (1485 + (i - (stats.length - 1) / 2) * 70) +
                    ')'
                "
                font-size="48"
            >
                <text x="105" text-anchor="start">
                    {{ t('poll.' + stat.key) }}
                </text>
                <text x="968" text-anchor="end" fill="#c6ffdb">
                    {{ stat.value }}
                </text>
            </g>
            <rect
                x="70"
                y="1680"
                width="940"
                height="150"
                rx="75"
                fill="#ffdc7f"
            />
            <text
                x="540"
                y="1775"
                :font-size="Math.min(65, 950 / title.length)"
                fill="#362058"
            >
                {{ title }}
            </text>
        </svg>
        <Button data-testid="save-card" @click="save"
            ><Download />{{ t('poll.download') }}</Button
        >
    </template>
</template>
<style scoped>
.titles {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    justify-content: center;
}
.portrait {
    width: min(100%, 32dvh);
    height: auto;
    margin: auto;
    border-radius: 1rem;
}
</style>
