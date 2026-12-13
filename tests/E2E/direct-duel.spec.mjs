import { test, expect } from './fixture.mjs';

test('[compact] two players choose, confirm and finish a direct duel back in the lobby', async ({
    party,
}) => {
    const {
        tv,
        phones: [host, rival],
    } = await party.open(2);
    await expect(rival.getByTestId('duel-open')).toHaveCount(0);
    await host.locator('[data-lobby-options]').click();
    await host.getByTestId('duel-open').click();
    await host.getByTestId('duel-kind').selectOption('math');
    await host.getByTestId('duel-invite').click();
    await expect(host.getByTestId('duel-start')).toBeDisabled();
    await party.sync();
    await expect(tv.getByTestId('duel-invitation')).toBeVisible();
    await rival.getByTestId('duel-accept').click();
    await expect(rival.getByTestId('duel-accept')).toBeDisabled();
    await party.sync();
    await host.getByTestId('duel-start').click();
    await expect(host.getByTestId('duel')).toHaveAttribute(
        'data-stage',
        'predict',
    );
    const { room } = await party.advance();
    expect(room.party.duel.kind).toBe('math');
    expect(room.party.duel.solution).toBeUndefined();
    await host.locator('[data-duel-choice]').first().click();
    await expect(host.getByTestId('duel-saved')).toBeVisible();
    await rival.locator('[data-duel-choice]').first().click();
    await expect(rival.getByTestId('duel-result')).toBeVisible();
    await party.sync();
    await expect(tv.getByTestId('duel-result')).toBeInViewport();
    expect((await party.advance()).room.party).toBeNull();
    await host.locator('[data-lobby-options]').click();
    await expect(host.getByTestId('party-open')).toBeInViewport();
    await expect(tv.getByTestId('duel')).toHaveCount(0);
});
