<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { useTranslations } from '@/composables/useTranslations';

const open = defineModel<boolean>('open', { required: true });
defineProps<{
    title: string;
    description: string;
    hiddenDescription?: boolean;
    contentClass?: string;
}>();
const { t } = useTranslations('interface');
const desktop = useMediaQuery('(min-width: 768px)');
</script>

<template>
    <Drawer v-model:open="open" :swipe-direction="desktop ? 'right' : 'down'">
        <DrawerContent v-if="open" class="game-drawer" :class="contentClass">
            <DrawerTitle>{{ title }}</DrawerTitle>
            <DrawerDescription :class="{ 'sr-only': hiddenDescription }">{{
                description
            }}</DrawerDescription>
            <slot />
            <DrawerClose as-child
                ><Button variant="secondary">{{
                    t('close')
                }}</Button></DrawerClose
            >
        </DrawerContent>
    </Drawer>
</template>
