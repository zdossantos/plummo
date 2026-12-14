<script setup lang="ts">
import { vButtonShape } from '@/lib/buttonShape';
import { computed, ref } from 'vue';
import { ArrowLeft, ArrowRight, Check, Shuffle } from '@lucide/vue';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import { selectAccessory, randomAppearance } from '@/lib/plummo';
import type { Catalog } from '@/types/rooms';
const props = defineProps<{ catalog: Catalog; code: string }>();
const color = defineModel<string>('color', { required: true });
const accessories = defineModel<string[]>('accessories', { required: true });
const { t } = useTranslations('plummo');
const rooms = useTranslations('rooms');
const ui = useTranslations('interface');
const slots = computed(
    () =>
        props.catalog.slots ?? [
            ...new Set(props.catalog.accessories.map((item) => item.slot)),
        ],
);
const page = ref(0);
function select(id: string) {
    accessories.value = selectAccessory(
        accessories.value,
        id,
        props.catalog.accessories,
    );
}
function randomize() {
    const next = randomAppearance(props.catalog);
    color.value = next.color;
    accessories.value = next.accessories;
}
function worn(slot: string) {
    return props.catalog.accessories.find(
        (item) => item.slot === slot && accessories.value.includes(item.id),
    );
}

const active = ref(slots.value[0] ?? 'head');
const options = computed(() =>
    props.catalog.accessories.filter((i) => i.slot === active.value),
);
const pages = computed(() => Math.max(1, Math.ceil(options.value.length / 4)));
const current = computed(() => worn(active.value));
const crops: Record<string, string> = {
    cap: '102.0 -23.5 307 307',
    crown: '112.0 -1.5 275 275',
    beanie: '105.0 -27.5 280 280',
    'wizard-hat': '86.0 -62.5 323 323',
    'bucket-hat': '93.0 -23.0 305 305',
    flower: '252.0 97.0 134 134',
    'round-glasses': '114.0 124.5 275 275',
    sunglasses: '112.0 123.5 281 281',
    'heart-glasses': '111.0 123.5 280 280',
    monocle: '218.5 204.0 209 209',
    'pirate-patch': '108.0 112.5 279 279',
    'bow-tie': '172.0 297.0 151 151',
    tie: '176.5 327.0 140 140',
    kerchief: '177.0 302.5 157 157',
    scarf: '144.0 303.0 194 194',
    medal: '180.0 324.0 139 139',
    wand: '316.5 146.0 269 269',
    fan: '342.5 190.0 197 197',
    microphone: '305.0 196.0 272 272',
    scepter: '311.0 155.0 268 268',
    'top-hat': '101.0 -33.0 293 293',
    'cowboy-hat': '81.0 -45.0 338 338',
    'pirate-hat': '83.0 -48.5 329 329',
    moustache: '185.0 224.0 131 131',
    lollipop: '323.0 162.0 249 249',
    paintbrush: '317.0 159.0 257 257',
    maraca: '324.0 166.0 248 248',
    balloon: '301.0 92.0 322 322',
};
</script>
<template>
    <div class="pl-title">
        <span
            >{{ rooms.t('profile_title')
            }}<small>{{ rooms.t('lobby_label') }} · {{ code }}</small></span
        ><button v-button-shape type="button" @click="randomize">
            <Shuffle />{{ rooms.t('shuffle') }}
        </button>
    </div>
    <div class="profileHero">
        <PlummoAvatar class="pet" :color="color" :accessories="accessories" />
    </div>
    <div id="pl-wardrobe">
        <div class="pl-colors" role="group" :aria-label="t('colors')">
            <button
                v-for="o in catalog.colors"
                :key="o.id"
                v-button-shape
                type="button"
                :aria-label="t('palette.' + o.id)"
                :aria-pressed="color === o.id"
                @click="color = o.id"
            >
                <span
                    :style="{
                        '--light': o.light,
                        '--tone': o.color,
                        '--shade': o.dark,
                    }"
                    ><Check v-if="color === o.id"
                /></span>
            </button>
        </div>
        <div class="pl-slots" role="group" :aria-label="t('accessories')">
            <button
                v-for="slot in slots"
                :key="slot"
                v-button-shape
                type="button"
                :aria-label="t(slot)"
                :aria-pressed="active === slot"
                @click="
                    active = slot;
                    page = 0;
                "
            >
                {{ t(slot) }}<i v-if="worn(slot)" />
            </button>
        </div>
        <div class="pl-items">
            <button
                v-button-shape
                type="button"
                :aria-label="ui.t('previous')"
                :disabled="pages === 1"
                @click="page = (page + pages - 1) % pages"
            >
                <ArrowLeft />
            </button>
            <button
                v-for="item in options.slice(page * 4, page * 4 + 4)"
                :key="item.id"
                v-button-shape
                type="button"
                :aria-label="t('items.' + item.id)"
                :aria-pressed="current?.id === item.id"
                @click="select(item.id)"
            >
                <svg
                    :viewBox="crops[item.id] ?? '0 0 512 512'"
                    aria-hidden="true"
                >
                    <image
                        v-if="item.back"
                        :href="'/plummo/' + item.back"
                        width="512"
                        height="512"
                    />
                    <image
                        :href="'/plummo/' + item.front"
                        width="512"
                        height="512"
                    />
                </svg>
            </button>
            <button
                v-button-shape
                type="button"
                :aria-label="ui.t('next')"
                :disabled="pages === 1"
                @click="page = (page + 1) % pages"
            >
                <ArrowRight />
            </button>
        </div>
        <div class="pl-status" role="status">
            {{ current ? t('items.' + current.id) : t('empty') }}
            <span>{{ page + 1 }} / {{ pages }}</span>
        </div>
    </div>
</template>
<style scoped>
.pl-title,
.pl-title button,
#pl-wardrobe button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    font-weight: 600;
    min-width: 0;
}
.pl-title {
    font-size: 21px;
    text-align: left;
}
.pl-title small {
    display: block;
    color: #dfcfed;
    font-size: 15px;
}
.pl-title button {
    background: #ffffff16;
    border-radius: var(--button-radius);
}
.profileHero {
    display: grid;
    place-items: center;
    container-type: size;
    flex: 1;
}
:global(.mobile-controller[data-keyboard] .profileHero),
:global(.mobile-controller[data-keyboard] #pl-wardrobe) {
    display: none;
}
#pl-wardrobe .pl-colors button {
    width: auto;
    height: auto;
    background: none;
    border: 0;
    box-shadow: none;
    padding: 0;
}
.pl-items button svg {
    max-width: 90%;
    max-height: 42px;
}
.pl-title {
    justify-content: space-between;
}
.pl-title button {
    padding-inline: 13px;
    font-size: 16px;
}
.profileHero {
    max-height: 300px;
    min-height: 0;
}
.profileHero .pet {
    width: min(97cqh, 77cqw);
}
#pl-wardrobe {
    display: grid;
    gap: 8px;
}
.pl-colors,
.pl-slots,
.pl-items {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 4px;
    align-items: center;
}
.pl-colors span {
    border-radius: 50%;
    width: 40px;
    height: 40px;
    border: 2px solid #251336;
    display: grid;
    place-items: center;
    background: radial-gradient(
        circle at 30% 25%,
        var(--light) 0%,
        var(--tone) 50%,
        var(--shade) 90%
    );
    box-shadow:
        inset 0 3px #ffffff42,
        0 2px #1c0d29;
}
.pl-colors [aria-pressed='true'] span {
    outline: 3px solid var(--cream);
    outline-offset: 1px;
    color: white;
}
.pl-colors svg {
    stroke-width: 3;
    filter: drop-shadow(0 1px 1px #21162f);
}
.pl-slots {
    grid-template-columns: repeat(4, 1fr);
    background: #25123a;
    border-radius: 16px;
    padding: 3px;
}
.pl-slots button {
    font-size: 16px;
    border-radius: var(--button-radius);
    gap: 4px;
    min-height: 44px;
}
.pl-slots button[aria-pressed='true'] {
    background: var(--gold);
    color: var(--ink);
}
.pl-slots i {
    background: currentColor;
    width: 5px;
    height: 5px;
    border-radius: 50%;
}
.pl-items button {
    border-radius: var(--button-radius);
    min-height: 48px;
    background: #ffffff16;
}
.pl-items button[aria-pressed] {
    background: #fff6de;
    aspect-ratio: 1;
    width: 100%;
    border: 2px solid var(--ink);
    box-shadow: 0 3px #1c0d29;
}
.pl-items button[aria-pressed='true'] {
    background: #98e9ca;
    box-shadow:
        inset 0 0 0 2px white,
        0 3px #1c0d29;
}
.pl-items img {
    width: 90%;
    height: auto;
    max-height: 52px;
}
.pl-items button:last-child {
    grid-column: 6;
}
.pl-status {
    font-size: 15px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: #fff4d6;
    padding-inline: 4px;
}
.pl-status span {
    color: #dfcfed;
}
@media (max-height: 700px), (max-width: 355px) {
    .profile-body {
        gap: 4px;
    }
    #pl-wardrobe {
        gap: 5px;
    }
    .pl-items button[aria-pressed] {
        aspect-ratio: auto;
        height: 48px;
    }
    .pl-items img {
        max-height: 42px;
    }
    .pl-status {
        font-size: 14px;
    }
}

@media (max-height: 500px) and (orientation: landscape) {
    .profileHero {
        grid-column: 1;
        grid-row: 2/4;
        height: 100%;
    }
    #pl-wardrobe {
        grid-row: 1/3;
        grid-column: 2;
        gap: 3px;
    }
    .pl-status {
        display: none;
    }
    .pl-title button svg {
        display: none;
    }
}
</style>
