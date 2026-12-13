import { expect, test } from 'bun:test';
import { effectScope, nextTick, reactive } from 'vue';
import { useRoundDraft } from '../../resources/js/components/useRoundDraft';

function player(
    type: 'phrase' | 'bluff' | 'mini_games' | 'connection' | 'confession',
) {
    const scope = effectScope();
    const sent: unknown[] = [];
    let finish!: (ok: boolean) => void;
    const props = reactive({
        game: {
            type,
            id: 8,
            round: { number: 2 },
            phase: 'writing' as const,
            me: { eligible: true, submitted: false, draft: 'before' },
        },
        phone: true,
        connected: true,
        busy: false,
        send: (action: string, values: Record<string, unknown>) => {
            sent.push([action, values]);
            return new Promise<boolean>((resolve) => {
                finish = resolve;
            });
        },
    });
    const draft = scope.run(() => useRoundDraft(props, 0))!;
    function typeText(text: string) {
        draft.draft.value = text;
        draft.input();
    }
    return {
        ...draft,
        props,
        typeText,
        sent,
        finish: (ok: boolean) => finish(ok),
        stop: () => scope.stop(),
    };
}

for (const mode of ['connection', 'confession'] as const) {
    test(mode + ' never sends private input without confirmation', async () => {
        const d = player(mode);
        d.typeText('private');
        await Bun.sleep(10);
        void d.save();
        expect(d.sent).toEqual([]);
        const skip = d.save(true, true);
        expect(d.sent).toEqual([
            ['write', { game_id: 8, round: 2, submit: true, text: '' }],
        ]);
        d.finish(false);
        await skip;
        expect(d.failed.value).toBe(true);
        expect(d.draft.value).toBe('private');
        d.stop();
    });
}

test('a late phrase save cannot mark the new round as failed', async () => {
    const d = player('phrase');
    d.typeText('first');
    const first = d.save();
    expect(d.sent).toEqual([
        ['draft', { game_id: 8, round: 2, suffix: 'first' }],
    ]);
    d.props.game.round.number++;
    d.props.game.me.draft = 'next';
    await nextTick();
    d.finish(false);
    await first;
    expect(d.failed.value).toBe(false);
    expect(d.draft.value).toBe('next');
    const second = d.save(true);
    expect(d.sent[1]).toEqual([
        'submit',
        { game_id: 8, round: 3, suffix: 'next' },
    ]);
    d.finish(true);
    await second;
    d.stop();
});

test('bluff keeps the latest local edit across snapshots and reconnects', async () => {
    const d = player('bluff');
    d.props.connected = false;
    d.typeText('one');
    d.props.game.me.draft = 'remote';
    await Bun.sleep(10);
    expect(d.sent).toHaveLength(0);
    expect(d.draft.value).toBe('one');
    d.props.connected = true;
    await Bun.sleep(10);
    expect(d.sent[0]).toEqual([
        'write',
        { game_id: 8, round: 2, text: 'one', submit: false },
    ]);
    d.typeText('two');
    d.finish(true);
    await Bun.sleep(10);
    expect(d.sent[1]).toEqual([
        'write',
        { game_id: 8, round: 2, text: 'two', submit: false },
    ]);
    d.finish(true);
    await nextTick();
    expect(d.dirty.value).toBe(false);
    d.stop();
});

test('an in-flight save never schedules another write after unmount', async () => {
    const d = player('mini_games');
    d.typeText('first');
    const first = d.save();
    d.typeText('second');
    d.stop();
    d.finish(true);
    await first;
    await Bun.sleep(10);
    expect(d.sent).toHaveLength(1);
});

test('submit during autosave sends the latest edit exactly once', async () => {
    const d = player('bluff');
    d.typeText('one');
    const first = d.save();
    d.props.busy = true;
    d.typeText('two');
    void d.save(true);
    void d.save(true);
    expect(d.sent).toHaveLength(1);
    d.props.busy = false;
    d.finish(true);
    await first;
    await nextTick();
    expect(d.sent[1]).toEqual([
        'write',
        { game_id: 8, round: 2, text: 'two', submit: true },
    ]);
    d.finish(true);
    await nextTick();
    expect(d.sent).toHaveLength(2);
    d.stop();
});

for (const cancel of ['round', 'offline', 'unmount', 'paused']) {
    test('cancel queued submission on ' + cancel, async () => {
        const d = player('phrase');
        d.typeText('one');
        const first = d.save();
        void d.save(true);
        expect(d.submitting.value).toBe(true);
        if (cancel === 'round') d.props.game.round.number++;
        if (cancel === 'offline') d.props.connected = false;
        if (cancel === 'unmount') d.stop();
        if (cancel === 'paused')
            Object.assign(d.props.game, { phase: 'paused' });
        await nextTick();
        d.finish(true);
        await first;
        await nextTick();
        expect(d.sent).toHaveLength(1);
        d.stop();
    });
}
