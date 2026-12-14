import { test, expect } from './fixture.mjs';

test('unlikely pairs share a word only after both confirm [compact]', async ({
    party,
}) => {
    const {
        tv,
        phones: [chief, guest],
    } = await party.open(2);
    await chief.locator('[data-lobby-options]').click();
    await chief.locator('[data-choose-game]').click();
    await chief.locator('[data-game-option="connection"]').click();
    await chief.locator('[data-lobby-options]').click();
    await chief.locator('[data-settings]').click();
    await chief.getByTestId('connection-variant').selectOption('duo');
    await chief.locator('[data-apply]').click();
    await expect
        .poll(async () => (await party.state()).room.gameSetup?.variant)
        .toBe('duo');
    await party.start('connection');
    const lights = tv.locator(
        '.paper-stage[data-live]:not([data-scene="forest"]) .lobby-light',
    );
    await expect(lights).toHaveCount(2);
    await tv.emulateMedia({ reducedMotion: 'no-preference' });
    const angle = () =>
        lights.first().evaluate((el) => getComputedStyle(el).transform);
    const initial = await angle();
    await expect.poll(angle).not.toBe(initial);
    await tv.emulateMedia({ reducedMotion: 'reduce' });
    await expect
        .poll(() =>
            lights.evaluateAll(
                (nodes) => nodes.flatMap((el) => el.getAnimations()).length,
            ),
        )
        .toBe(0);
    await expect(chief.locator('.connection-rule')).toContainText('Alex');
    await expect(guest.locator('.connection-rule')).toContainText('Camille');
    await expect(chief.locator('.mini-question')).toHaveText(
        await tv.locator('.mini-question').innerText(),
    );
    await chief.locator('#mini-text').fill('Bike');
    await chief.getByRole('button', { name: 'Send', exact: true }).click();
    await party.sync();
    await expect(tv.getByText('Bike', { exact: true })).toHaveCount(0);
    await guest.reload();
    await guest.locator('#mini-text').fill('Bicycles');
    await guest.getByRole('button', { name: 'Send', exact: true }).click();
    await party.sync();
    for (const answer of ['Bike', 'Bicycles'])
        await expect(tv.getByText(answer, { exact: true })).toBeVisible();
    await expect(tv.locator('.connection-score')).toHaveText(['+65', '+65']);
});

test('chief can cancel a default bonus quiz and restart in another mode [compact]', async ({
    party,
}) => {
    const {
        phones: [chief, guest],
    } = await party.open(2);
    await party.start('quiz');
    await expect
        .poll(async () => (await party.state()).game.settings.bonuses)
        .toBe(true);
    await guest.locator('.command-trigger').click();
    await expect(guest.locator('[data-cancel-game]')).toHaveCount(0);
    await guest.locator('.command-play').click();
    await chief.locator('.command-trigger').click();
    chief.once('dialog', (dialog) => dialog.dismiss());
    await chief.locator('[data-cancel-game]').click();
    expect((await party.state()).game.type).toBe('quiz');
    chief.once('dialog', (dialog) => dialog.accept());
    await chief.locator('[data-cancel-game]').click();
    await expect.poll(async () => (await party.state()).game).toBeNull();
    await party.sync();
    await party.start('connection');
    await expect(chief.locator('#mini-text')).toBeVisible();
});

test('eight players can read long answers on the shared screen', async ({
    party,
}) => {
    const { tv, phones } = await party.open(8);
    await party.start('connection');
    await Promise.all(
        phones.map(async (phone, i) => {
            await phone
                .locator('#mini-text')
                .fill('abcdefghijklmnopqrstuvwxy012345' + i);
            await phone
                .getByRole('button', { name: 'Send', exact: true })
                .click();
        }),
    );
    await party.sync();
    await expect(tv.locator('.connection-answer')).toHaveCount(8);
    expect(
        await tv
            .locator('.connection-seat')
            .evaluateAll((seats) =>
                seats.every(
                    (seat) =>
                        seat.scrollHeight <= seat.clientHeight + 1 &&
                        seat.scrollWidth <= seat.clientWidth + 1,
                ),
            ),
    ).toBe(true);
});
