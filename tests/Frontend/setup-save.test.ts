import { expect, test } from 'bun:test';
import { effectScope, nextTick, ref } from 'vue';
import { useSetupSave } from '../../resources/js/composables/useSetupSave';
import type { GameSetupState } from '../../resources/js/types/rooms';

const quiz: GameSetupState = { type: 'quiz', rounds: 5, duration: 30 };

function prepare() {
    const scope = effectScope();
    const enabled = ref(true);
    const busy = ref(false);
    const sent: GameSetupState[] = [];
    let finish!: (ok: boolean) => void;
    const queue = scope.run(() =>
        useSetupSave(
            enabled,
            busy,
            (settings) => {
                sent.push(settings);
                return new Promise<boolean>((resolve) => {
                    finish = resolve;
                });
            },
            0,
        ),
    )!;
    return {
        ...queue,
        enabled,
        busy,
        sent,
        finish: (ok: boolean) => finish(ok),
        stop: () => scope.stop(),
    };
}

test('queues only the latest settings until the room is available, then retries explicitly', async () => {
    const q = prepare();
    q.busy.value = true;
    q.changeSetup(quiz);
    const packs = [7];
    q.changeSetup({ ...quiz, duration: 45, packs });
    packs.push(9);
    await Bun.sleep(10);
    expect(q.setupPending.value).toBe(true);
    expect(q.sent).toHaveLength(0);
    q.busy.value = false;
    await nextTick();
    expect(q.sent).toEqual([{ ...quiz, duration: 45, packs: [7] }]);
    q.finish(false);
    await nextTick();
    expect(q.setupFailed.value).toBe(true);
    q.busy.value = true;
    await nextTick();
    q.busy.value = false;
    await nextTick();
    expect(q.sent).toHaveLength(1);
    q.retrySetup();
    q.finish(true);
    await nextTick();
    expect(q.setupPending.value).toBe(false);
    expect(q.setupFailed.value).toBe(false);
    q.stop();
});

test('a late failure cannot block newer settings', async () => {
    const q = prepare();
    q.changeSetup(quiz);
    await Bun.sleep(10);
    q.changeSetup({ ...quiz, duration: 40 });
    await Bun.sleep(10);
    expect(q.sent).toHaveLength(1);
    q.finish(false);
    await nextTick();
    expect(q.setupFailed.value).toBe(false);
    expect(q.sent.map((s) => s.duration)).toEqual([30, 40]);
    q.finish(true);
    await nextTick();
    expect(q.setupPending.value).toBe(false);
    q.stop();
});

test('losing control discards both buffered settings and stale errors', async () => {
    const q = prepare();
    q.changeSetup(quiz);
    await Bun.sleep(10);
    q.changeSetup({ ...quiz, duration: 35 });
    q.enabled.value = false;
    await nextTick();
    q.finish(false);
    await Bun.sleep(10);
    expect(q.setupFailed.value).toBe(false);
    expect(q.setupPending.value).toBe(false);
    expect(q.sent).toHaveLength(1);
    q.stop();
});
