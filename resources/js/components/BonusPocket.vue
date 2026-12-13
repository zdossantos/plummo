<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue';
import RoomDrawer from '@/components/RoomDrawer.vue';

import { helpfulBonus as helpful } from '@/lib/bonuses';
import BonusIcon from '@/components/BonusIcon.vue';
import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerDescription,
    DrawerClose,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import type { BonusState } from '@/types/rooms';
const props = defineProps<{
    bonuses: BonusState;
    busy?: boolean;
    connected?: boolean;
}>();
const emit = defineEmits<{
    launch: [id: string];
    replace: [itemId: string, replaceId: string | null];
}>();
const { t } = useTranslations('rooms');
const hidden = computed(() =>
    props.bonuses.effects.some((e) => e.kind === 'mystery'),
);
const strike = computed(() =>
    props.bonuses.effects.some((e) => e.kind === 'strike'),
);
const defensive = (kind: string) =>
    ['shield', 'soap', 'boomerang', 'reflect', 'karma'].includes(kind);
// Keep the remaining object under the same thumb when its neighbour is used.
const rightSlot = ref<string>();
watch(
    () => props.bonuses.inventory.map((item) => item.id),
    (ids) => {
        if (ids.length === 2 && !ids.includes(rightSlot.value ?? ''))
            rightSlot.value = ids[1];
        if (!ids.length) rightSlot.value = undefined;
    },
    { immediate: true },
);
const preview = ref<string>();
let timer: ReturnType<typeof setTimeout>;
let held = false;
let pointer: number | undefined;
function dismiss() {
    clearTimeout(timer);
    preview.value = undefined;
    pointer = undefined;
    window.removeEventListener('blur', dismiss);
}
function start(event: PointerEvent, kind: string) {
    if (!event.isPrimary || event.button !== 0) return;
    dismiss();
    held = false;
    pointer = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture(pointer);
    window.addEventListener('blur', dismiss);
    timer = setTimeout(() => {
        held = true;
        preview.value = hidden.value ? 'mystery' : kind;
    }, 380);
}
function release(event: PointerEvent) {
    if (pointer === event.pointerId) dismiss();
}
function launch(event: MouseEvent, id: string) {
    // Browsers dispatch click after pointerup, including after a long press.
    if (!held || event.detail === 0) emit('launch', id);
}
watch(
    [hidden, () => props.bonuses.inventory.map((i) => i.id).join(':')],
    dismiss,
);
onUnmounted(dismiss);
const info = ref(false);
defineExpose({
    canShowInfo: computed(
        () => !hidden.value && props.bonuses.inventory.length > 0,
    ),
    showInfo: () => {
        info.value = true;
    },
});
const choosing = ref(false);
watch(
    () => props.bonuses.pending?.id,
    () => {
        choosing.value = false;
    },
);
watch(
    () => hidden.value || !props.bonuses.inventory.length,
    (locked) => {
        if (locked) info.value = false;
    },
);
</script>
<template>
    <div
        v-if="bonuses.enabled"
        class="bonus-pocket"
        :aria-label="t('bonus_pocket')"
    >
        <button
            v-if="bonuses.pending"
            type="button"
            class="bonus-pending"
            :aria-label="t('bonus_new')"
            :disabled="busy || connected === false"
            @click="choosing = true"
        >
            <BonusIcon
                :kind="hidden ? 'mystery' : bonuses.pending.kind"
            /><small>{{ t('bonus_new') }}</small>
        </button>
        <span v-if="!bonuses.inventory.length" class="empty-pocket">{{
            t('pocket_empty')
        }}</span>
        <RoomDrawer
            v-model:open="info"
            :title="t('bonus_pocket')"
            :description="t('bonus_pocket')"
            hidden-description
        >
            <div
                v-for="item in bonuses.inventory"
                :key="item.id"
                class="bonus-guide"
            >
                <BonusIcon :kind="item.kind" />
                <div>
                    <strong
                        >{{
                            t(
                                helpful(item.kind)
                                    ? 'bonus_category_helpful'
                                    : 'bonus_category_prank',
                            )
                        }}
                        · {{ t('bonus_' + item.kind) }}</strong
                    >
                    <p>{{ t('bonus_hint_' + item.kind) }}</p>
                </div>
            </div>
        </RoomDrawer>
        <div
            v-for="item in bonuses.inventory"
            :key="item.id"
            class="bonus-slot"
            :class="{ 'right-slot': item.id === rightSlot }"
        >
            <button
                type="button"
                class="bonus-object"
                :class="{
                    'bonus-carried-away': strike && !defensive(item.kind),
                    'bonus-mystery': hidden,
                    'bonus-helpful': !hidden && helpful(item.kind),
                    'bonus-prank': !hidden && !helpful(item.kind),
                }"
                :data-bonus="hidden ? 'mystery' : item.kind"
                :aria-label="
                    t('bonus_launch', {
                        name: hidden
                            ? t('bonus_mystery_name')
                            : t('bonus_' + item.kind),
                    })
                "
                :disabled="
                    busy ||
                    connected === false ||
                    !bonuses.canUse ||
                    item.canUse === false
                "
                @mousedown.prevent
                @pointerdown="start($event, item.kind)"
                @pointerup="release"
                @pointercancel="release"
                @lostpointercapture="release"
                @contextmenu.prevent
                @click="launch($event, item.id)"
            >
                <BonusIcon :kind="hidden ? 'mystery' : item.kind" /><span
                    class="object-label"
                    >{{
                        hidden
                            ? t('bonus_mystery_name')
                            : t('bonus_' + item.kind)
                    }}</span
                >
            </button>
        </div>
        <Teleport v-if="preview" to="body">
            <div class="bonus-preview" role="status">
                <div>
                    <strong
                        >{{ t('bonus_' + preview) }} ·
                        {{
                            t(
                                helpful(preview)
                                    ? 'bonus_category_helpful'
                                    : 'bonus_category_prank',
                            )
                        }}</strong
                    >
                    <p>{{ t('bonus_hint_' + preview) }}</p>
                    <small>{{ t('release_choice') }}</small>
                </div>
            </div>
        </Teleport>
        <div v-if="strike" class="bonus-strike-sign" aria-hidden="true">
            <BonusIcon kind="strike" />
        </div>
        <Drawer v-model:open="choosing">
            <DrawerContent
                v-if="choosing && bonuses.pending"
                class="game-drawer bonus-replace-drawer"
            >
                <DrawerTitle>{{ t('bonus_replace_title') }}</DrawerTitle>
                <DrawerDescription>{{
                    t('bonus_replace_hint', {
                        name: hidden
                            ? t('bonus_mystery_name')
                            : t('bonus_' + bonuses.pending.kind),
                    })
                }}</DrawerDescription>
                <details v-if="!hidden">
                    <summary>
                        {{
                            t('bonus_info', {
                                name: t('bonus_' + bonuses.pending.kind),
                            })
                        }}
                    </summary>
                    <p>{{ t('bonus_hint_' + bonuses.pending.kind) }}</p>
                    <p v-for="item in bonuses.inventory" :key="item.id">
                        <strong>{{ t('bonus_' + item.kind) }}</strong>
                        {{ t('bonus_hint_' + item.kind) }}
                    </p>
                </details>
                <div class="bonus-replace-options">
                    <Button
                        v-for="item in bonuses.inventory"
                        :key="item.id"
                        type="button"
                        :disabled="busy || connected === false"
                        @click="emit('replace', bonuses.pending!.id, item.id)"
                    >
                        <BonusIcon :kind="hidden ? 'mystery' : item.kind" />{{
                            t('bonus_replace', {
                                name: hidden
                                    ? t('bonus_mystery_name')
                                    : t('bonus_' + item.kind),
                            })
                        }}
                    </Button>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    :disabled="busy || connected === false"
                    @click="emit('replace', bonuses.pending.id, null)"
                    >{{ t('bonus_discard') }}</Button
                >
                <DrawerClose as-child
                    ><Button type="button" variant="outline">{{
                        t('bonus_later')
                    }}</Button></DrawerClose
                >
            </DrawerContent>
        </Drawer>
    </div>
</template>

<style scoped>
.empty-pocket {
    font-size: 13px;
    font-weight: 700;
    opacity: 0.8;
    align-self: center;
}
</style>
