<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import AdminLayout from '@/components/AdminLayout.vue';
import { useTranslations } from '@/composables/useTranslations';
const { t } = useTranslations('admin');
</script>
<template>
    <AdminLayout :title="t('title')">
        <p class="text-lg">{{ t('dashboard_intro') }}</p>
        <Link href="/" class="text-sm underline">{{ t('play') }}</Link>
    </AdminLayout>
</template>
