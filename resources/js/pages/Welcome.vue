<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { Monitor, Smartphone } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import ThemePicker from '@/components/ThemePicker.vue';
import { useTranslations } from '@/composables/useTranslations';
const { t } = useTranslations('home');
</script>
<template>
    <Head :title="t('title')" />
    <main
        class="mx-auto flex h-dvh max-w-7xl flex-col overflow-y-auto px-6 py-8 md:px-16"
    >
        <header class="flex flex-wrap items-center justify-between gap-6">
            <span class="text-3xl font-black tracking-tight text-primary"
                >Plummo</span
            >
        </header>
        <section
            class="grid flex-1 items-center gap-12 py-16 md:grid-cols-[1.2fr_1fr]"
        >
            <div>
                <h1
                    class="max-w-xl text-5xl leading-tight font-black tracking-tight lg:text-7xl"
                >
                    {{ t('title') }}
                </h1>
                <p class="mt-6 max-w-lg text-xl leading-relaxed">
                    {{ t('intro') }}
                </p>
                <p class="mt-4 max-w-lg text-muted-foreground">
                    {{ t('players') }}
                </p>
                <div class="mt-8 flex flex-wrap gap-3">
                    <Button as="a" href="/host" size="lg">{{
                        t('host')
                    }}</Button>
                    <Button as="a" href="/join" variant="outline" size="lg">{{
                        t('join')
                    }}</Button>
                </div>
            </div>
            <div class="grid gap-5">
                <article class="rounded-3xl bg-card p-8 shadow-sm">
                    <Monitor
                        class="mb-6 size-10 text-primary"
                        aria-hidden="true"
                    />
                    <h2 class="text-2xl font-bold">{{ t('screen') }}</h2>
                    <p class="mt-3 leading-relaxed text-muted-foreground">
                        {{ t('screen_detail') }}
                    </p>
                </article>
                <article class="rounded-3xl bg-card p-8 shadow-sm">
                    <Smartphone
                        class="mb-6 size-10 text-primary"
                        aria-hidden="true"
                    />
                    <h2 class="text-2xl font-bold">{{ t('phone') }}</h2>
                    <p class="mt-3 leading-relaxed text-muted-foreground">
                        {{ t('phone_detail') }}
                    </p>
                </article>
            </div>
        </section>
        <footer><ThemePicker /></footer>
    </main>
</template>
