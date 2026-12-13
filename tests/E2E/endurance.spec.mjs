import { test, expect } from './fixture.mjs';
import { setTimeout as delay } from 'node:timers/promises';

const minutes = Number(process.env.E2E_MINUTES || 0);
if (!Number.isInteger(minutes) || minutes < 0 || minutes > 120)
    throw Error('E2E_MINUTES must be 0..120');
if (minutes) {
    // Limit recorder memory on hour-long runs.
    test.use({ trace: 'off', video: 'off' });
}
test('A quiz rematch preserves identities and cumulative scores', async ({
    party,
}, info) => {
    test.setTimeout((minutes + 3) * 60_000);
    const { tv, phones } = await party.open(3);
    const [chief] = phones;
    const before = (await party.state()).room.players;
    const identity = (players) => players.map((p) => [p.id, p.name]);
    const scores = new Map(before.map((p) => [p.id, 0]));
    const stats = [];
    const until = Date.now() + minutes * 60_000;
    await chief.locator('[data-lobby-options]').click();
    await chief.locator('[data-settings]').click();
    await chief.getByRole('checkbox', { name: /Allow contents/ }).check();
    await chief.locator('[data-apply]').click();
    await expect
        .poll(async () => (await party.state()).room.gameSetup.allow_repeats)
        .toBe(true);
    let previous;
    do {
        if (previous) {
            await chief.getByTestId('party-replay').click();
            await expect(chief.locator('[data-lobby-options]')).toBeVisible();
        }
        await party.start('quiz');
        let state = await party.state();
        const id = state.game.id;
        expect(id).not.toBe(previous);
        previous = id;
        const start = Date.now();
        for (let n = 1; n <= 5; n++) {
            await expect(
                tv.getByText('Quiz · Question ' + n + ' / 5'),
            ).toBeVisible();
            const replies = await Promise.all(
                phones.map(async (p, i) => {
                    // Fixed reaction order with a rotating late player.
                    if (minutes) await delay(((i + n) % 3) * 600);
                    const [r] = await Promise.all([
                        p.waitForResponse(
                            (r) => r.url().endsWith('/answer') && r.ok(),
                        ),
                        p
                            .locator(
                                '.game-choice[data-answer="' +
                                    ((i + n) % 2) +
                                    '"] > button:first-child',
                            )
                            .click(),
                    ]);
                    return r.json();
                }),
            );
            const reveal = replies.find((r) => r.game.phase === 'reveal');
            expect(reveal.game.round.number).toBe(n);
            for (const [i, response] of replies.entries()) {
                const player = response.me.id;
                const gain = reveal.game.round.awards[player] ?? 0;
                if ((i + n) % 2) expect(gain).toBe(0);
                else expect(gain).toBeGreaterThan(0);
                scores.set(player, scores.get(player) + gain);
            }
            if (minutes) {
                await expect
                    .poll(async () => (await party.state()).game.phase)
                    .not.toBe('reveal');
                state = await party.state();
            } else state = await party.advance();
        }
        expect(state.game.phase).toBe('results');
        expect(identity(state.room.players)).toEqual(identity(before));
        for (const p of state.room.players)
            expect(p.score).toBe(scores.get(p.id));
        await expect(tv.locator('.game-results-scene')).toBeVisible();
        const sample = {
            game: id,
            ms: Date.now() - start,
            heapBytes: await Promise.all(
                [tv, ...phones].map((p) =>
                    p.evaluate(() => performance.memory.usedJSHeapSize),
                ),
            ),
        };
        stats.push(sample);
        if (minutes) console.log(JSON.stringify(sample));
    } while (stats.length < 2 || Date.now() < until);
    await info.attach('measurements', {
        body: JSON.stringify(stats),
        contentType: 'application/json',
    });
});
