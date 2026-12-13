<script setup lang="ts">
import ThemePicker from '@/components/ThemePicker.vue';
defineProps<{ displayOnly?: boolean }>();
</script>
<template>
    <header class="room-header">
        <span class="text-3xl font-black tracking-tight text-primary"
            >plum<span>mo</span></span
        >
        <ThemePicker v-if="!displayOnly" /> <slot />
    </header>
</template>
