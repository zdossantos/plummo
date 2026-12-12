<script setup lang="ts">
defineProps<{ strokes: number[][][] }>();
</script>
<template>
    <svg
        viewBox="0 0 1000 1000"
        class="chain-paper"
        fill="none"
        stroke="#27204e"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="12"
    >
        <polyline
            v-for="(line, i) in strokes"
            :key="i"
            :points="
                line.length === 1 ? line[0] + ' ' + line[0] : line.join(' ')
            "
        />
    </svg>
</template>
<style scoped>
.chain-paper {
    display: block;
    width: min(100%, 32vh);
    aspect-ratio: 1;
    margin: auto;
    background: white;
    border-radius: 0.75rem;
    box-shadow: 0 0 0 1px var(--border);
}
</style>
