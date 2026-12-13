import { test, expect } from './fixture.mjs';

test('a custom party shares one stable programme before all players confirm', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    const [host, ...guests] = phones;
    await host.locator('[data-lobby-options]').click();
    await host.getByTestId('party-open').click();
    await host.getByTestId('party-custom').click();
    await host.getByTestId('party-format').selectOption('nuit');
    await host.getByTestId('party-mood').selectOption('competition');
    await host.getByTestId('party-prepare').click();
    await expect(host.locator('.program li')).toHaveCount(12);
    await party.sync();
    const labels = await host.locator('.program li').allTextContents();
    for (const page of [tv, ...guests]) {
        await expect(page.locator('.program li')).toHaveText(labels);
    }
    await expect(tv.locator('.program li').last()).toBeInViewport();
    await tv.reload();
    await expect(tv.locator('.program li')).toHaveText(labels);
    await expect(host.getByTestId('party-start')).toBeDisabled();
    for (const guest of guests) await guest.getByTestId('party-ready').click();
    await expect(host.getByTestId('party-start')).toBeEnabled();
    await host.getByTestId('party-start').click();
    await expect
        .poll(async () => (await party.state()).room.party.phase)
        .toBe('playing');
});
