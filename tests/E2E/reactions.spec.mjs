import { test, expect } from './fixture.mjs';

test('applause travels from two phones to TV without replacing a draft', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    await Promise.all(
        phones.slice(0, 2).map(async (p) => {
            await p.locator('.command-trigger').click();
            await p.locator('.message-shortcut').click();
            await p.locator('#chat-message').fill('Still private');
            await p.locator('#chat-message').blur();
            await p.getByRole('button', { name: '👏', exact: true }).click();
            await expect(
                p.getByRole('button', { name: '👏', exact: true }),
            ).toBeDisabled();
            await expect(p.locator('#chat-message')).toHaveValue(
                'Still private',
            );
        }),
    );
    await party.sync();
    await expect(tv.locator('.group-cheer')).toHaveCount(2);
    await expect(tv.getByText('Still private')).toHaveCount(0);
});

test('music opener blocks after TV reload and resumes with the same lineup', async ({
    party,
}) => {
    const {
        tv,
        phones: [host, ...guests],
        code,
    } = await party.open(3);
    const { promisify } = await import('node:util');
    const { execFile } = await import('node:child_process');
    await tv.locator('.sound-controls button').click();
    await expect
        .poll(async () => (await party.state()).room.audioReady)
        .toBe(true);
    await host.locator('[data-lobby-options]').click();
    await host.getByTestId('party-open').click();
    await host.getByTestId('party-custom').click();
    await host.getByTestId('party-format').selectOption('nuit');
    await host.getByTestId('party-mood').selectOption('competition');
    await host.getByTestId('party-prepare').click();
    await expect(host.locator('.program li')).toHaveCount(12);
    await promisify(execFile)('php', [
        'tests/E2E/control.php',
        'music-first',
        code,
    ]);
    await tv.reload();
    await party.sync();
    for (const guest of guests) await guest.getByTestId('party-ready').click();
    await party.sync();
    await expect(host.getByTestId('party-sound-needed')).toBeVisible();
    await expect(host.getByTestId('party-start')).toBeDisabled();
    await expect(tv.getByTestId('party-sound-needed')).toBeVisible();
    await tv.locator('.sound-controls button').click();
    await expect
        .poll(async () => (await party.state()).room.audioReady)
        .toBe(true);
    await party.sync();
    await host.getByTestId('party-start').click();
    await expect
        .poll(async () => (await party.state()).game?.type)
        .toBe('blind_test');
});
