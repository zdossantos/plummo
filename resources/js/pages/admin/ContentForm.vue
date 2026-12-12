<script setup lang="ts">
import TextReader from '@/components/TextReader.vue';
import PageDeck from '@/components/PageDeck.vue';
import PagedList from '@/components/PagedList.vue';
import PagedTextField from '@/components/PagedTextField.vue';
import { computed } from 'vue';
import { Link, useForm } from '@inertiajs/vue3';
import AdminLayout from '@/components/AdminLayout.vue';
import { Button } from '@/components/ui/button';
import { useTranslations } from '@/composables/useTranslations';
import { contentTypes } from '@/types/admin';
import type { Content, ContentType, Tag } from '@/types/admin';
const props = defineProps<{ content: Content | null; tags: Tag[] }>();
const { t } = useTranslations('admin');
const form = useForm({
    type: props.content?.type ?? ('quiz' as ContentType),
    published: props.content?.published ?? false,
    payload: {
        question: '',
        choices: ['', '', '', ''],
        correct: 0,
        title: '',
        artist: '',
        word: '',
        other: '',
        prompt: '',
        answer: '',
        format: 'definition' as const,
        ...props.content?.payload,
    },
    tag_ids: props.content?.tags.map((tag) => tag.id) ?? [],
    audio: null as File | null,
});
const errors = computed(() => Object.values(form.errors));
function submit(published: boolean) {
    form.published = published;
    const url = props.content
        ? `/admin/contents/${props.content.id}`
        : '/admin/contents';
    if (props.content && !form.audio) {
        form.transform((data) => data).patch(url);
    } else {
        form.transform((data) => ({
            ...data,
            ...(props.content ? { _method: 'patch' } : {}),
        })).post(url);
    }
}
function upload(event: Event) {
    form.audio = (event.target as HTMLInputElement).files?.[0] ?? null;
}
</script>
<template>
    <AdminLayout :title="t(content ? 'edit_content' : 'new_content')">
        <Link href="/admin/contents" class="text-sm underline">{{
            t('back_contents')
        }}</Link>
        <form
            class="flex min-h-0 flex-1 flex-col gap-3"
            @submit.prevent="submit(form.published)"
        >
            <div
                v-if="errors.length"
                role="alert"
                class="flex items-center gap-2 text-destructive"
            >
                <p class="text-summary">
                    {{ Object.values(form.errors).join(' · ') }}
                </p>
                <TextReader :text="Object.values(form.errors).join(' · ')" />
            </div>
            <PageDeck
                ><label class="grid gap-2"
                    >{{ t('type')
                    }}<select
                        id="content-type"
                        v-model="form.type"
                        class="rounded-xl border bg-background p-3"
                    >
                        <option
                            v-for="type in contentTypes"
                            :key="type"
                            :value="type"
                        >
                            {{ t(type) }}
                        </option>
                    </select></label
                >
                <template
                    v-if="form.type === 'quiz' || form.type === 'affinity'"
                >
                    <label class="grid gap-2"
                        >{{ t('question')
                        }}<PagedTextField
                            v-model="form.payload.question"
                            :maxlength="form.type === 'affinity' ? 180 : 500"
                        />
                    </label>
                    <label
                        v-for="(_, index) in form.payload.choices"
                        :key="index"
                        class="grid gap-2"
                        >{{ t('choice', { number: index + 1 })
                        }}<PagedTextField
                            v-model="form.payload.choices[index]"
                            :maxlength="form.type === 'affinity' ? 60 : 200"
                    /></label>
                    <label v-if="form.type === 'quiz'" class="grid gap-2"
                        >{{ t('correct')
                        }}<select
                            v-model="form.payload.correct"
                            class="rounded-xl border bg-background p-3"
                        >
                            <option
                                v-for="(_, index) in form.payload.choices"
                                :key="index"
                                :value="index"
                            >
                                {{ t('choice', { number: index + 1 }) }}
                            </option>
                        </select></label
                    >
                </template>
                <template v-else-if="form.type === 'blind_test'">
                    <label class="grid gap-2"
                        >{{ t('song_title')
                        }}<PagedTextField
                            v-model="form.payload.title"
                            :maxlength="200"
                    /></label>
                    <label class="grid gap-2"
                        >{{ t('artist')
                        }}<PagedTextField
                            v-model="form.payload.artist"
                            :maxlength="200"
                    /></label>
                    <label class="grid gap-2"
                        >{{ t('audio')
                        }}<input
                            type="file"
                            accept=".mp3,.wav,.ogg,.m4a"
                            @change="upload"
                    /></label>
                    <p class="text-sm text-muted-foreground">
                        {{ t('audio_help') }}
                    </p>
                    <audio
                        v-if="content?.payload.audio_path"
                        :src="`/admin/contents/${content.id}/audio`"
                        controls
                        class="w-full"
                    />
                </template>
                <label
                    v-else-if="form.type === 'drawing'"
                    for="content-word"
                    class="grid gap-2"
                    >{{ t('word')
                    }}<input
                        id="content-word"
                        v-model="form.payload.word"
                        maxlength="100"
                        class="rounded-xl border bg-background p-3"
                    /><span class="text-sm text-muted-foreground">{{
                        t('word_help')
                    }}</span></label
                >
                <template v-else-if="form.type === 'bluff'">
                    <label class="grid gap-2"
                        >{{ t('question')
                        }}<PagedTextField
                            v-model="form.payload.question"
                            :maxlength="500"
                    /></label>
                    <label class="grid gap-2"
                        >{{ t('bluff_answer')
                        }}<PagedTextField
                            v-model="form.payload.answer"
                            :maxlength="120"
                    /></label>
                    <label class="grid gap-2"
                        >{{ t('bluff_format')
                        }}<select v-model="form.payload.format">
                            <option
                                v-for="format in [
                                    'definition',
                                    'expression',
                                    'anecdote',
                                ]"
                                :key="format"
                                :value="format"
                            >
                                {{ t('bluff_' + format) }}
                            </option>
                        </select></label
                    >
                </template>
                <template v-else-if="form.type === 'impostor'">
                    <label class="grid gap-2"
                        >{{ t('word')
                        }}<PagedTextField
                            v-model="form.payload.word"
                            :maxlength="60"
                    /></label>
                    <label class="grid gap-2"
                        >{{ t('other_word')
                        }}<PagedTextField
                            v-model="form.payload.other"
                            :maxlength="60"
                    /></label>
                </template>
                <label v-else-if="form.type === 'social'" class="grid gap-2"
                    >{{ t('question')
                    }}<PagedTextField
                        v-model="form.payload.question"
                        :maxlength="180"
                /></label>
                <label v-else-if="form.type === 'tribunal'" class="grid gap-2"
                    >{{ t('tribunal_subject')
                    }}<PagedTextField
                        v-model="form.payload.question"
                        :maxlength="500"
                    />
                </label>
                <label v-else class="grid gap-2"
                    >{{ t('prompt')
                    }}<PagedTextField
                        v-model="form.payload.prompt"
                        :maxlength="240"
                    />
                </label>
                <fieldset
                    class="flex min-h-0 flex-1 flex-col gap-3 rounded-xl border p-4"
                >
                    <legend class="px-2 font-bold">{{ t('tags') }}</legend>
                    <p v-if="!tags.length">{{ t('no_tags') }}</p>
                    <PagedList :items="tags" :row-height="72"
                        ><template #default="{ item: tag }">
                            <label class="flex items-center gap-2"
                                ><input
                                    v-model="form.tag_ids"
                                    type="checkbox"
                                    :value="tag.id" /><span
                                    class="text-summary flex-1 min-w-0"
                                    >{{ tag.name }}</span
                                ><TextReader :text="tag.name"
                            /></label> </template
                    ></PagedList>
                </fieldset>
                <p class="text-sm text-muted-foreground">
                    {{ t('publish_help') }}
                </p></PageDeck
            >
            <div class="flex flex-wrap gap-4">
                <Button
                    type="button"
                    variant="outline"
                    :disabled="form.processing"
                    @click="submit(false)"
                    >{{ t('save_draft') }}</Button
                ><Button
                    type="button"
                    :disabled="form.processing"
                    @click="submit(true)"
                    >{{ t('publish') }}</Button
                >
            </div>
        </form>
    </AdminLayout>
</template>
