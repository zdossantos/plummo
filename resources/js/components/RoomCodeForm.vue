<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { useTemplateRef } from 'vue';
import { Link, useForm } from '@inertiajs/vue3';
import GameSpotlight from '@/components/GameSpotlight.vue';
const { t } = useTranslations('rooms');
const manual = useForm({ code: '' });
const codeField = useTemplateRef('codeField');

function join() {
    manual
        .transform(({ code }) => ({ code: code.trim().toUpperCase() }))
        .post('/join', {
            preserveState: 'errors',
            onError: () => codeField.value?.focus(),
        });
}
</script>
<template>
    <form class="game-panel justify-center" @submit.prevent="join">
        <GameSpotlight type="social" class="welcome-star" />
        <h1 class="text-4xl">{{ t('join_title') }}</h1>
        <p>{{ t('phone_hint') }}</p>
        <label for="room-code" class="font-bold">{{ t('code') }}</label>
        <input
            id="room-code"
            ref="codeField"
            v-model="manual.code"
            autocomplete="off"
            autocapitalize="characters"
            maxlength="6"
            required
            class="text-3xl tracking-widest uppercase"
            :aria-invalid="!!manual.errors.code"
            :aria-describedby="
                manual.errors.code ? 'room-code-error' : undefined
            "
        />
        <p v-if="manual.errors.code" id="room-code-error" role="alert">
            {{ manual.errors.code }}
        </p>
        <Button type="submit" size="lg" :disabled="manual.processing">{{
            t('join')
        }}</Button>
        <Button
            as="a"
            variant="ghost"
            size="sm"
            href="/host"
            data-testid="host-room"
            >{{ t('host_room') }}</Button
        >
        <Link href="/guide" class="self-start underline underline-offset-4">{{
            t('how_to_play')
        }}</Link>
    </form>
</template>
