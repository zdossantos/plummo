import {
    computed,
    onScopeDispose,
    ref,
    shallowRef,
    watch,
    type Ref,
} from 'vue';
import type { GameSetupState } from '@/types/rooms';

export function useSetupSave(
    enabled: Readonly<Ref<boolean>>,
    busy: Readonly<Ref<boolean>>,
    send: (settings: GameSetupState) => Promise<boolean>,
    delay = 250,
) {
    const pending = shallowRef<GameSetupState | null>(null);
    const setupPending = computed(() => pending.value !== null);
    const setupFailed = ref(false);
    let sending = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function changeSetup(settings: GameSetupState) {
        if (!enabled.value) return;
        // A reactive pack or trial selection can still change while we wait.
        pending.value = JSON.parse(JSON.stringify(settings)) as GameSetupState;
        setupFailed.value = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
            timer = undefined;
            void flush();
        }, delay);
    }

    async function flush() {
        if (sending || busy.value || timer || setupFailed.value) return;
        sending = true;
        try {
            while (pending.value && enabled.value && !busy.value && !timer) {
                const settings: GameSetupState = pending.value;
                const saved = await send(settings);
                // Only the latest draft owns both success and failure.
                if (pending.value !== settings) continue;
                if (!saved) {
                    setupFailed.value = true;
                    break;
                }
                pending.value = null;
            }
        } finally {
            sending = false;
        }
    }

    function retrySetup() {
        setupFailed.value = false;
        void flush();
    }

    function discard() {
        clearTimeout(timer);
        timer = undefined;
        pending.value = null;
        setupFailed.value = false;
    }
    watch(enabled, (active) => {
        if (!active) discard();
    });
    watch(busy, (blocked) => {
        if (!blocked) void flush();
    });
    onScopeDispose(discard);

    return { changeSetup, setupPending, setupFailed, retrySetup };
}
