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

for (const sweep of [true, false])
    test(
        '[compact] two rivals see the series score through ' +
            (sweep ? 'a sweep' : 'a tied final'),
        async ({ party }) => {
            const {
                tv,
                phones: [host, rival],
            } = await party.open(2);
            await host.locator('[data-lobby-options]').click();
            await host.getByTestId('duel-open').click();
            await expect(host.getByTestId('duel-kind')).toHaveValue('series');
            await host.getByTestId('duel-invite').click();
            await expect(host.getByTestId('duel-start')).toBeDisabled();
            await party.sync();
            await rival.getByTestId('duel-accept').click();
            await expect(rival.getByTestId('duel-accept')).toBeDisabled();
            await party.sync();
            await host.getByTestId('duel-start').click();
            const rounds = sweep ? 2 : 3;
            for (let round = 1; round <= rounds; round++) {
                await expect(host.getByTestId('duel')).toHaveAttribute(
                    'data-stage',
                    'predict',
                );
                const intro = (await party.state()).room.party.duel;
                const duel = (await party.advance()).room.party.duel;
                expect(duel.round).toBe(round);
                if (sweep) {
                    let pick = 0;
                    if (duel.go)
                        await expect(host.locator('.buzz')).toHaveClass(
                            /\bgo\b/,
                        );
                    else if (duel.kind === 'math')
                        pick = duel.options.indexOf(
                            duel.prompt
                                .split(' + ')
                                .map(Number)
                                .reduce((a, b) => a + b),
                        );
                    else if (duel.kind === 'memory')
                        pick = intro.sequence[duel.prompt - 1] - 1;
                    else
                        pick = duel.options.findIndex(
                            (x) =>
                                duel.options.filter((y) => y === x).length ===
                                1,
                        );
                    await host
                        .locator('[data-duel-choice="' + pick + '"]')
                        .click();
                    await expect(host.getByTestId('duel-saved')).toBeVisible();
                }
                await party.advance();
                await expect(tv.getByTestId('duel-result')).toBeInViewport();
                await expect(rival.locator('.arena .stars')).toHaveText([
                    sweep ? (round === 1 ? '★☆' : '★★') : '☆☆',
                    '☆☆',
                ]);
                if (round === rounds) {
                    await expect(
                        tv.getByTestId('series-result'),
                    ).toBeInViewport();
                    await expect(
                        host.getByTestId('series-result'),
                    ).toBeInViewport();
                    if (sweep)
                        await expect(
                            tv.getByTestId('series-result'),
                        ).toContainText('Camille');
                }
                await party.advance();
            }
            await expect(tv.getByTestId('duel')).toHaveCount(0);
        },
    );
