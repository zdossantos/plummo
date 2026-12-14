import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useTimeoutFn } from '@vueuse/core';
import { usePage } from '@inertiajs/vue3';
import { RoomPresence } from '@/lib/room-presence';
import type { Realtime } from '@/lib/room-realtime';
import { restoreSnapshot } from '@/lib/room-snapshot';
import { RoomRequests } from '@/lib/room-requests';
import { useTranslations } from '@/composables/useTranslations';
import type { GameState, Player, RoomState, Snapshot } from '@/types/rooms';

const csrfToken = () =>
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
        ?.content ?? '';

export function useRoom(
    code: string | null,
    initial?: Snapshot,
    phone = false,
    audioReady?: () => boolean,
) {
    const room = ref<RoomState | null>(initial?.room ?? null);
    const game = ref<GameState | null>(initial?.game ?? null);
    const clock = ref(Date.now() / 1000);
    let offset = (initial?.serverTime ?? clock.value) - clock.value;
    const seconds = computed(() =>
        Math.max(
            0,
            Math.ceil((game.value?.deadline ?? 0) - clock.value - offset),
        ),
    );
    const serverNow = computed(() => clock.value + offset);
    const canChat = ref(initial?.canChat ?? false);
    const page = usePage();
    const me = ref<Player | null>(initial?.me ?? null);
    const error = ref('');
    let errorAction = '';
    const closed = ref(false);
    const connected = ref(true);
    const active = computed(
        () =>
            !!code &&
            !closed.value &&
            (!phone || (!!me.value && me.value.status !== 'left')),
    );
    const online = ref(true);
    const offline = () => {
        online.value = false;
        connected.value = false;
        presence.pause();
    };
    const reconnect = () => {
        online.value = true;
        if (active.value) presence.resume();
        else if (phone && page.props.me && !me.value)
            void request('presence', 'POST', undefined, true);
        else connected.value = true;
    };
    const busy = ref(false);
    const errors = ref<Record<string, string[]>>({});
    const { t } = useTranslations('rooms');
    const requests = new RoomRequests();
    const presenceLimited = ref(false);
    const actionsLimited = ref(false);
    const { start: resumeActions } = useTimeoutFn(
        () => (actionsLimited.value = false),
        () => requests.remaining(false),
        { immediate: false },
    );
    const notice = computed(() => {
        if (closed.value) return error.value;
        if (online.value && presenceLimited.value) return t('presence_limited');
        if (online.value && actionsLimited.value) return t('actions_limited');
        return phone && !connected.value ? t('reconnect_hint') : error.value;
    });
    const presence = new RoomPresence(
        requests,
        () =>
            void request(
                phone ? 'presence' : 'screen-presence',
                'POST',
                undefined,
                true,
            ),
        () =>
            !phone &&
            game.value?.type === 'drawing' &&
            game.value.phase === 'drawing',
    );
    let revision: string | null = null;
    let stopped = false;

    async function request(
        action: string,
        method = 'POST',
        body?: unknown,
        background = false,
        preserveError = false,
    ): Promise<boolean> {
        if (!code || busy.value || closed.value || stopped) return false;
        if (action === 'screen-presence')
            body = { audio_ready: audioReady?.() ?? false };
        const ticket = requests.begin(background);
        if (!ticket) return false;
        busy.value = requests.busy;
        const preserveExistingError = preserveError && errorAction !== action;
        if (!background && !preserveExistingError) errors.value = {};
        let succeeded = false;
        const timeout = setTimeout(() => ticket.controller.abort(), 8000);
        try {
            const response = await fetch(
                `/rooms/${code}${action ? '/' + action : ''}`,
                {
                    method,
                    signal: ticket.controller.signal,
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken(),
                        ...(revision ? { 'X-Plummo-Revision': revision } : {}),
                    },
                    body: body === undefined ? undefined : JSON.stringify(body),
                },
            );
            if (stopped || !requests.current(ticket)) return false;
            ticket.controller.signal.throwIfAborted();
            if (background) presenceLimited.value = response.status === 429;
            if (response.status === 429) {
                requests.throttle(
                    background,
                    response.headers.get('Retry-After'),
                );
                if (!background) {
                    actionsLimited.value = true;
                    resumeActions();
                }
                return false;
            }
            // A returning display stays offline until the current snapshot is validated.
            if (phone || !response.ok)
                connected.value = online.value && response.status < 500;
            if (!response.ok) {
                const { status } = response;
                if (status === 422) {
                    const data = await response.json();
                    ticket.controller.signal.throwIfAborted();
                    if (!requests.current(ticket)) return false;
                    errors.value = data.errors;
                    error.value =
                        Object.values(errors.value).flat()[0] ??
                        t('room_error');
                } else if (status === 409 && action === 'ready') {
                    error.value = t('setup_changed');
                } else if (status === 409 && action === 'bonuses') {
                    error.value = t('bonus_missed');
                } else if (status === 404 || status === 410) {
                    closed.value = true;
                    error.value = t(
                        status === 404 ? 'closed' : 'removed_from_room',
                    );
                } else {
                    error.value = t(
                        status === 403 ? 'forbidden' : 'room_error',
                    );
                }
                errorAction = action;
                return false;
            }
            if (response.status === 204) {
                error.value = '';
                closed.value = true;
                return true;
            }
            const payload = await response.json();
            if (stopped || !requests.current(ticket)) return false;
            ticket.controller.signal.throwIfAborted();
            const data = restoreSnapshot(
                payload,
                revision ? room.value : null,
                game.value,
            );
            if (data.room.code !== code.toUpperCase())
                throw new Error('Invalid room snapshot');
            if (!phone) connected.value = online.value;
            if (
                !preserveExistingError &&
                (!background || !Object.keys(errors.value).length)
            )
                error.value = '';
            revision = response.headers.get('X-Plummo-Revision');
            canChat.value = data.canChat ?? false;
            room.value = data.room;
            me.value = data.me;
            game.value = data.game ?? null;
            if (data.serverTime) offset = data.serverTime - Date.now() / 1000;
            succeeded = true;
            return true;
        } catch {
            if (!stopped && requests.current(ticket)) {
                errorAction = action;
                if (background) presenceLimited.value = false;
                connected.value = false;
                error.value = t('network');
            }
            return false;
        } finally {
            clearTimeout(timeout);
            if (requests.finish(ticket)) {
                busy.value = requests.busy;
                if (active.value)
                    presence.settled(background ? succeeded : undefined);
            }
        }
    }
    onMounted(() => {
        connected.value = online.value = navigator.onLine;
        window.addEventListener('offline', offline);
        window.addEventListener('online', reconnect);
        watch(
            active,
            (enabled, _, cleanup) => {
                if (!enabled) return;
                clock.value = Date.now() / 1000;
                const clockTimer = setInterval(
                    () => (clock.value = Date.now() / 1000),
                    100,
                );
                if (online.value) presence.resume();
                cleanup(() => {
                    clearInterval(clockTimer);
                    presence.pause();
                });
            },
            { immediate: true },
        );

        const realtime = page.props.realtime as Realtime | null;
        if (!code || !realtime?.key) return;
        watch(
            () =>
                active.value &&
                online.value &&
                (!phone || me.value?.status === 'connected'),
            async (subscribe, _, cleanup) => {
                if (!subscribe) return;
                let cancelled = false;
                let disconnect: (() => void) | undefined;
                cleanup(() => {
                    cancelled = true;
                    disconnect?.();
                });
                try {
                    const { subscribeRoom } =
                        await import('@/lib/room-realtime');
                    if (!cancelled)
                        disconnect = subscribeRoom(
                            code,
                            realtime,
                            csrfToken(),
                            () => presence.invalidate(),
                        );
                } catch {
                    // A missing realtime bundle or transport must not interrupt HTTP presence.
                }
            },
            { immediate: true },
        );
    });
    onUnmounted(() => {
        stopped = true;
        window.removeEventListener('offline', offline);
        window.removeEventListener('online', reconnect);
        requests.abort();
    });
    return {
        room,
        me,
        game,
        seconds,
        serverNow,
        canChat,
        error: notice,
        errors,
        closed,
        busy: computed(() => busy.value || actionsLimited.value),
        connected: computed(() => connected.value && !presenceLimited.value),
        request,
    };
}
