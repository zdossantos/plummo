import { test, expect } from './fixture.mjs';

test('silent TV celebrates the sole correct player without covering room controls', async ({
    party,
}) => {
    const { tv, phones } = await party.open(2);
    await party.start('quiz');
    await expect(
        tv.getByText('Question 1 / 5', { exact: false }).first(),
    ).toBeVisible();
    await Promise.all(
        phones.map((p, i) =>
            p
                .locator(
                    '.game-choice[data-answer="' +
                        i +
                        '"] > button:first-child',
                )
                .click(),
        ),
    );
    await party.sync();
    const spot = tv.getByTestId('presenter-act');
    const actor = spot.locator('[data-act="cheer"]');
    await expect(actor).toBeVisible();
    const { game } = await party.state();
    const winner = Object.keys(game.round.answers).find(
        (id) => game.round.answers[id] === game.round.correct,
    );
    const player = await tv
        .locator('[data-dock-player="' + winner + '"]')
        .boundingBox();
    const box = await spot.boundingBox();
    const dx = player.x + player.width / 2 - box.x - box.width / 2;
    await expect(actor).toHaveAttribute(
        'data-look',
        Math.abs(dx) < 24 ? 'center' : dx < 0 ? 'left' : 'right',
    );
    expect(
        await actor.evaluate(
            (el) => el.getAnimations({ subtree: true }).length,
        ),
    ).toBe(0);
    const qr = await tv.getByTestId('screen-header-qr').boundingBox();
    expect(box.x + box.width).toBeLessThan(qr.x);
    await expect(spot).toHaveCount(0);
    await tv.reload();
    await expect(tv.getByTestId('player-dock')).toBeVisible();
    await expect(spot).toHaveCount(0);
});

test('a quiet lobby gets one nap above the invitation, without blocking the QR code', async ({
    party,
}) => {
    const { tv } = await party.open(2);
    // Keep presence requests on real time while the lobby stays idle.
    await tv.reload();
    await expect(tv.getByTestId('player-dock')).toBeVisible();
    const spot = tv.getByTestId('presenter-act');
    await expect(spot.locator('[data-act="nap"]')).toBeVisible({
        timeout: 55000,
    });
    const box = await spot.boundingBox();
    const join = await tv.getByTestId('screen-join').boundingBox();
    const intro = await tv.locator('.screen-lobby p').first().boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThan(intro.y);
    expect(
        box.y + box.height <= join.y ||
            box.x + box.width <= join.x ||
            box.x >= join.x + join.width,
    ).toBe(true);
    await expect(spot).toHaveCount(0);
});
