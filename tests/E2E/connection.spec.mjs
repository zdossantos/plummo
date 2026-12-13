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
    await expect(chief.locator('.connection-rule')).toContainText('Alex');
    await expect(guest.locator('.connection-rule')).toContainText('Camille');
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
