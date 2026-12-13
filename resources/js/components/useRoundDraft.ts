import { computed, ref, watch } from 'vue';
import type {
    BluffGameState,
    DrawingSender,
    MiniGameState,
    PhraseGameState,
} from '@/types/rooms';

type WritingGame = BluffGameState | MiniGameState | PhraseGameState;
type WritingProps = {
    game: Pick<WritingGame, 'id' | 'type' | 'phase'> & {
        round: { number: number };
        me: Pick<
            NonNullable<WritingGame['me']>,
            'draft' | 'eligible' | 'submitted'
        > | null;
    };
    phone?: boolean;
    busy?: boolean;
    connected?: boolean;
    send?: DrawingSender;
};

export function useRoundDraft(props: WritingProps, delay = 300) {
    const explicit = computed(
        () =>
            props.game.type === 'confession' ||
            props.game.type === 'connection',
    );
    const draft = ref(props.game.me?.draft ?? '');
    const dirty = ref(false);
    const pending = ref(false);
    const failed = ref(false);
    const sending = ref(false);
    const queued = ref(false);
    const submitting = computed(() => sending.value || queued.value);
    const submitBlocked = computed(
        () =>
            submitting.value ||
            props.connected === false ||
            (props.busy && !pending.value),
    );
    const canWrite = computed(
        () =>
            props.phone &&
            props.game.phase === 'writing' &&
            props.game.me?.eligible &&
            !props.game.me.submitted,
    );

    const roundKey = computed(() =>
        [props.game.id, props.game.round.number].join(':'),
    );
    const available = computed(
        () =>
            canWrite.value &&
            !props.busy &&
            !pending.value &&
            props.connected !== false,
    );

    function input() {
        dirty.value = true;
        failed.value = false;
    }

    function action(name: string, values: Record<string, unknown>) {
        return props.send?.(name, {
            game_id: props.game.id,
            round: props.game.round.number,
            ...values,
        });
    }

    async function save(submit = false, skip = false) {
        if (
            submit &&
            !explicit.value &&
            pending.value &&
            canWrite.value &&
            !submitBlocked.value
        ) {
            queued.value = true;
            return;
        }
        if (!available.value || (explicit.value && !submit)) return;
        const local = draft.value;
        const text = skip ? '' : local;
        const key = roundKey.value;
        pending.value = true;
        sending.value = submit;
        failed.value = false;
        try {
            const saved =
                props.game.type === 'phrase'
                    ? await action(submit ? 'submit' : 'draft', {
                          suffix: text,
                      })
                    : await action('write', { text, submit });
            if (key !== roundKey.value || draft.value !== local) return;
            dirty.value = !saved || text !== local;
            failed.value = !saved;
        } finally {
            pending.value = false;
            sending.value = false;
        }
    }

    // A tap during autosave belongs only to this writing phase and round.
    watch([roundKey, canWrite, () => props.connected], () => {
        queued.value = false;
    });
    watch(pending, (saving) => {
        if (saving || !queued.value) return;
        queued.value = false;
        if (available.value) void save(true);
    });
    watch(roundKey, () => {
        draft.value = props.game.me?.draft ?? '';
        dirty.value = false;
        failed.value = false;
    });
    watch(
        () => props.game.me?.draft,
        (value) => {
            if (!dirty.value && !pending.value) draft.value = value ?? '';
        },
    );

    // Vue cancels the timer on pause, disconnect, round change or unmount.
    watch(
        () =>
            available.value && !explicit.value && dirty.value && !failed.value,
        (ready, _, onCleanup) => {
            if (!ready) return;
            const timer = setTimeout(() => void save(), delay);
            onCleanup(() => clearTimeout(timer));
        },
    );

    return {
        canWrite,
        draft,
        dirty,
        failed,
        input,
        pending,
        save,
        submitting,
        submitBlocked,
        explicit,
        action,
        roundKey,
    };
}
