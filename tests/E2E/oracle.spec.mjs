import { test, expect } from './fixture.mjs';

test('Apéro invites a group challenge then keeps the prediction private through reload and the final wheel', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    const [host, a, b] = phones;
    await host.locator('[data-lobby-options]').click();
    await host.getByTestId('party-open').click();
    await host.getByTestId('party-custom').click();
    await host.getByTestId('party-format').selectOption('apero');
    await host.getByTestId('party-mood').selectOption('family');
    await host.getByTestId('party-prepare').click();
    await party.sync();
    for (const guest of [a, b]) await guest.getByTestId('party-ready').click();
    await host.getByTestId('party-start').click();
    await expect
        .poll(async () => (await party.state()).room.party.phase)
        .toBe('playing');
    async function finish() {
        let state = await party.state();
        for (let i = 0; i < 45 && state.room.party.phase === 'playing'; i++) {
            state = await party.advance({ refresh: false });
        }
        await party.sync();
        return state.room.party;
    }
    expect((await finish()).phase).toBe('break');
    await expect(tv.getByTestId('party-extras')).toContainText(
        'Surprise challenge',
    );
    await party.advance();
    expect((await finish()).event).toBe('oracle');
    await expect(tv.getByTestId('party-extras')).toContainText(
        'Make a prediction',
    );
    await expect(tv.locator('[data-predict]')).toHaveCount(0);
    await a.locator('[data-predict]').first().click();
    await expect(a.getByTestId('pick-saved')).toBeVisible();
    await a.reload();
    await expect(a.getByTestId('pick-saved')).toBeVisible();
    await expect(b.locator('[data-predict]')).toHaveCount(3);
    expect((await party.state()).room.party.pick).toBeNull();
    expect((await party.advance()).room.party.phase).toBe('wheel');
    expect((await party.advance()).room.party.phase).toBe('playing');
    expect((await finish()).phase).toBe('awards');
    await expect(tv.getByTestId('party-extras')).toContainText(
        'Prediction result',
    );
});
