<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { Link } from '@inertiajs/vue3';
import { nextTick, ref, watch, useTemplateRef } from 'vue';
import GameSpotlight from '@/components/GameSpotlight.vue';
import PlummoPicker from '@/components/PlummoPicker.vue';
import type { Player, Catalog } from '@/types/rooms';
type Profile = Pick<Player, 'name' | 'color' | 'accessories'>;
const props = defineProps<{
    code: string;
    initial: Profile | null;
    catalog: Catalog;
    busy: boolean;
    editing: boolean;
}>();
const emit = defineEmits<{ submit: [profile: Profile]; cancel: [] }>();
const { t } = useTranslations('rooms');
const ui = useTranslations('interface');
const name = ref(props.initial?.name ?? '');
const color = ref(props.initial?.color ?? 'violet');
const accessories = ref([...(props.initial?.accessories ?? [])]);
const customizing = ref(false);
const nameField = useTemplateRef('nameField');
const picker = useTemplateRef('picker');
watch(customizing, async (active) => {
    // Wait for v-show on the picker root before moving keyboard focus.
    await nextTick();
    if (active) picker.value?.focusColor();
    else nameField.value?.focus();
});

function advance() {
    if (props.busy || !name.value.trim()) return;
    if (customizing.value || !props.editing) submit();
    else customizing.value = true;
}
function submit() {
    emit('submit', {
        name: name.value,
        color: color.value,
        accessories: accessories.value,
    });
}
</script>
<template>
    <form class="game-panel" @submit.prevent="advance">
        <p class="text-xs font-bold text-primary">
            {{ t('code') }} · {{ code }}
        </p>
        <h1 class="text-3xl">{{ t('customize') }}</h1>
        <div
            v-show="!customizing"
            class="flex flex-1 flex-col justify-center gap-3"
        >
            <GameSpotlight v-if="!editing" type="social" />
            <label for="player-name" class="font-bold">{{ t('name') }}</label>
            <input
                id="player-name"
                ref="nameField"
                v-model="name"
                aria-describedby="player-name-hint"
                maxlength="30"
                required
                autocomplete="nickname"
            />
            <p id="player-name-hint" class="text-sm text-muted-foreground">
                {{ t('name_hint') }}
            </p>
        </div>
        <PlummoPicker
            v-show="customizing"
            ref="picker"
            v-model:color="color"
            v-model:accessories="accessories"
            :catalog="catalog"
        />
        <Button
            v-if="!editing && !customizing"
            type="submit"
            :disabled="busy || !name.trim()"
            >{{ t(busy ? 'joining' : 'enter') }}</Button
        >
        <div class="profile-actions flex gap-2">
            <Button
                v-if="customizing"
                type="button"
                variant="outline"
                @click="customizing = false"
                >{{ t('back_name') }}</Button
            >
            <Button
                v-if="editing"
                type="button"
                variant="ghost"
                :disabled="busy"
                @click="emit('cancel')"
                >{{ t('cancel') }}</Button
            >
            <Button
                v-if="!customizing"
                type="button"
                class="style-choice flex-1"
                variant="outline"
                :disabled="busy || !name.trim()"
                @click="customizing = true"
            >
                <span>{{ ui.t('continue') }}</span> · {{ t('profile_style') }}
            </Button>
            <Button
                v-else
                type="submit"
                class="flex-1"
                :disabled="busy || !name.trim()"
            >
                {{ busy ? t('joining') : editing ? t('save') : t('enter') }}
            </Button>
        </div>
        <Link
            v-if="!editing && !customizing"
            href="/join"
            class="text-center text-sm"
            >{{ t('back') }}</Link
        >
    </form>
</template>

<style scoped>
.profile-actions .style-choice {
    white-space: normal;
    height: auto;
    line-height: 1.15;
    gap: 0.3em;
    padding-inline: 8px;
}
</style>
