import { test, expect } from './fixture.mjs';

test('[compact] an express duel keeps picks private and resumes the same programme after the verdict', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    const [host, a, b] = phones;
    await host.locator('[data-lobby-options]').click();
    await host.getByTestId('party-open').click();
    await host.getByTestId('party-custom').click();
    await host.getByTestId('party-format').selectOption('apero');
    await host.getByTestId('party-mood').selectOption('competition');
    await host.getByTestId('party-prepare').click();
    await party.sync();
    for (const guest of [a, b]) await guest.getByTestId('party-ready').click();
    await host.getByTestId('party-start').click();
    await expect
        .poll(async () => (await party.state()).room.party.phase)
        .toBe('playing');
    let state = await party.state();
    for (let i = 0; i < 45 && state.room.party.phase === 'playing'; i++) {
        state = await party.advance({ refresh: false });
    }
    await party.sync();
    const duel = state.room.party.duel;
    expect(duel.stage).toBe('predict');
    await expect(tv.getByTestId('duel')).toBeVisible();
    await expect(tv.locator('[data-rival]')).toHaveCount(0);
    if (duel.twist !== 'crowd') {
        const pick = phones.map((p) => p.locator('[data-rival]').first());
        await Promise.any(
            pick.map((button) =>
                button.waitFor({ state: 'visible', timeout: 4500 }),
            ),
        );
        const eligible = (
            await Promise.all(pick.map((button) => button.isVisible()))
        ).indexOf(true);
        await pick[eligible].click();
        await expect(phones[eligible].getByTestId('duel-saved')).toBeVisible();
        expect((await party.state()).room.party.duel.mine).toBeNull();
    }
    const play = (await party.advance()).room.party.duel;
    expect(play.stage).toBe('play');
    expect(play.solution).toBeUndefined();
    const buttons = phones.map((p) => p.locator('[data-duel-choice]').first());
    await Promise.any(
        buttons.map((button) =>
            button.waitFor({ state: 'visible', timeout: 4500 }),
        ),
    );
    const who = (
        await Promise.all(buttons.map((button) => button.isVisible()))
    ).indexOf(true);
    await buttons[who].click();
    if (duel.kind === 'bluff') {
        await expect(phones[who].getByTestId('duel-result')).toBeVisible();
        await party.sync();
    } else {
        await expect(phones[who].getByTestId('duel-saved')).toBeVisible();
        await phones[who].reload();
        await expect(phones[who].getByTestId('duel-saved')).toBeVisible();
        expect((await party.advance()).room.party.duel.stage).toBe('result');
    }
    await expect(tv.getByTestId('duel-result')).toBeInViewport();
    const next = (await party.advance()).room.party;
    expect(next.phase).toBe('playing');
    expect(next.step).toBe(1);
    expect(next.duel).toBeUndefined();
});
