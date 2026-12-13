<script setup lang="ts">
const model = defineModel<string>({ required: true });
const props = defineProps<{
    id: string;
    maxlength: number;
    disabled?: boolean;
}>();
const emit = defineEmits<{ input: [] }>();

function update(event: Event) {
    if ((event as InputEvent).isComposing) return;
    const field = event.target as HTMLTextAreaElement;
    const characters = Array.from(field.value);
    if (characters.length > props.maxlength)
        field.value = characters.slice(0, props.maxlength).join('');
    if (field.value === model.value) return;
    model.value = field.value;
    emit('input');
}
</script>
<template>
    <div class="paged-field">
        <textarea
            :id="id"
            :value="model"
            :disabled="disabled"
            :aria-describedby="id + '-count'"
            class="overflow-y-auto"
            rows="3"
            @input="update"
            @compositionend="update"
        />
        <div :id="id + '-count'" class="text-right text-xs tabular-nums">
            {{ Array.from(model).length }} / {{ maxlength }}
        </div>
    </div>
</template>
