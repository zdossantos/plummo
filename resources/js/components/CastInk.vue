<script setup lang="ts">
defineProps<{
    costume?: string;
    act?: string;
    crown?: string;
    blocked?: boolean;
    letter?: string;
}>();
</script>
<template>
    <g
        aria-hidden="true"
        fill="#ffcc57"
        stroke="#432052"
        stroke-width="12"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
        <g v-if="costume === 'blind_test'">
            <path
                fill="none"
                stroke-width="29"
                d="M66 281C40 22 468 22 444 281"
            />
            <path
                fill="none"
                stroke="#83ede3"
                d="M66 281C40 22 468 22 444 281"
            />
            <rect
                v-for="x in [32, 406]"
                :key="x"
                :x="x"
                y="221"
                rx="26"
                width="65"
                height="114"
                fill="#ac86fb"
            />
            <path stroke="#fff" d="M57 248v40m374-40v40" />
        </g>
        <g v-if="costume === 'artist'">
            <path
                fill="#f35177"
                d="M102 154Q62 111 183 75L178 51L200 47L207 69Q340 55 320 118L288 139L136 181Z"
            />
            <path d="M373 427L435 239L465 248Z" /><path
                fill="#43e7d0"
                d="M435 239Q407 213 477 163Q502 253 465 248Z"
            />
        </g>
        <g
            v-if="costume === 'speaker'"
            class="cast-gavel"
            transform="translate(405 315) rotate(25)"
        >
            <path d="M0 65V-70" stroke-width="21" /><rect
                x="-59"
                y="-89"
                width="118"
                height="60"
                rx="14"
                fill="#c87d4b"
            />
        </g>
        <path
            v-if="crown"
            class="cast-crown"
            :fill="crown === 'paper' ? '#ffede3' : '#ffce37'"
            d="M274 102L232 18L302 46L332 -9L372 41L433 9L409 95Z"
        />
        <path
            v-if="blocked"
            fill="#ff658f"
            stroke-width="7"
            d="M246 313L282 306Q292 341 268 343Q251 344 246 313Z"
        />
        <g
            v-if="letter"
            class="cast-card"
            transform="translate(436 338) rotate(8)"
        >
            <path d="M0 63V-55" stroke-width="18" /><rect
                x="-58"
                y="-139"
                width="116"
                height="119"
                rx="19"
                fill="#fff6da"
            />
            <text
                y="-46"
                fill="#432052"
                stroke="none"
                font-family="sans-serif"
                font-weight="900"
                font-size="94"
                text-anchor="middle"
                >{{ letter }}</text
            >
        </g>
        <path
            v-if="act === 'love' || act === 'buddies'"
            fill="#ff658f"
            d="M64 182C-56 112 31 39 61 95C101 28 185 106 64 182Z"
        />
        <path
            v-if="act === 'cry'"
            fill="#7de7ff"
            d="M151 287Q89 360 150 359Q200 353 151 287Z"
        />
        <path
            v-if="act === 'nap' || act === 'confused'"
            fill="none"
            stroke="#814ccc"
            stroke-width="18"
            :d="
                act === 'nap'
                    ? 'M40 118H96L40 169H96M99 48H135L99 80H135'
                    : 'M35 88C38 23 140 74 75 113V134M75 161V166'
            "
        />
    </g>
</template>
