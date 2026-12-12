<script setup lang="ts">
import { useAppearance } from '@/composables/useAppearance';
import { useTranslations } from '@/composables/useTranslations';
import type { Appearance } from '@/types';

const { appearance, updateAppearance } = useAppearance();
const { t } = useTranslations('rooms');
const themes: Appearance[] = ['light', 'dark', 'system'];
</script>
<template>
    <select
        class="theme-picker"
        :aria-label="t('theme')"
        :value="appearance"
        @change="
            updateAppearance(
                ($event.target as HTMLSelectElement).value as Appearance,
            )
        "
    >
        <option v-for="theme in themes" :key="theme" :value="theme">
            {{ t(theme) }}
        </option>
    </select>
</template>
