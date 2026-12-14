<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { Link } from '@inertiajs/vue3';
import { ref } from 'vue';
import { ArrowRight, ArrowLeft } from '@lucide/vue';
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

const name = ref(props.initial?.name ?? '');
const color = ref(props.initial?.color ?? 'violet');
const accessories = ref([...(props.initial?.accessories ?? [])]);
function submit() {
    emit('submit', {
        name: name.value,
        color: color.value,
        accessories: accessories.value,
    });
}
</script>

<template>
    <form
        class="profile-page"
        @submit.prevent="!busy && name.trim() && submit()"
    >
        <header>
            <strong>plummo</strong
            ><Button
                v-if="editing"
                variant="ghost"
                type="button"
                @click="emit('cancel')"
                >{{ t('cancel') }}</Button
            ><Link v-else href="/join" :aria-label="t('back')"
                ><ArrowLeft
            /></Link>
        </header>
        <PlummoPicker
            v-model:color="color"
            v-model:accessories="accessories"
            :catalog="catalog"
            :code="code"
        />
        <div class="profile-form">
            <label for="player-name">{{ t('profile_nickname') }}</label>
            <input
                id="player-name"
                v-model="name"
                aria-describedby="player-name-hint"
                maxlength="30"
                required
                autocomplete="nickname"
                enterkeyhint="go"
            />
            <p id="player-name-hint" class="sr-only">{{ t('name_hint') }}</p>
            <Button type="submit" :disabled="busy || !name.trim()"
                >{{ busy ? t('joining') : editing ? t('save') : t('join_lobby')
                }}<ArrowRight
            /></Button>
        </div>
    </form>
</template>
<style scoped>
.profile-page {
    --gold: #ffdf60;
    --cream: #fff6de;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    gap: 12px;
    justify-content: center;
    padding-bottom: 8px;
    max-width: 520px;
    width: 100%;
    margin: auto;
}
header {
    display: flex;
    justify-content: space-between;
    font-size: 30px;
    color: var(--gold);
    align-items: center;
}
header a {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    background: #ffffff16;
    border-radius: var(--button-radius);
    color: var(--cream);
}
.profile-form {
    display: grid;
    gap: 10px;
    font-size: 18px;
}
.profile-form input {
    height: 54px;
    background: #fffaf0;
    border: 3px solid var(--ink);
    border-radius: 16px;
    color: var(--ink);
    font-size: 20px;
    padding: 8px 14px;
}
.profile-form button {
    width: 100%;
    min-height: 54px;
    border-radius: var(--button-radius);
    background: var(--gold);
    color: var(--ink);
    font-size: 20px;
    box-shadow: 0 5px #160e24;
}
@media (max-height: 710px) {
    .profile-page,
    .profile-form {
        gap: 4px;
    }
    .profile-form input,
    .profile-form button {
        min-height: 48px;
        height: 48px;
    }
}
@media (max-height: 500px) and (orientation: landscape) {
    .profile-page {
        display: grid;
        grid-template-columns: 36% 1fr;
        grid-template-rows: auto 1fr auto;
        max-width: none;
        gap: 4px 12px;
    }
    .profile-form {
        grid-column: 2;
        grid-row: 3;
    }
    .profile-form label {
        position: absolute;
        clip-path: inset(50%);
    }
    header {
        display: none;
    }
}
[data-keyboard] .profile-page {
    display: flex;
}
[data-keyboard] .profile-page > :not(.profile-form) {
    display: none;
}
</style>
