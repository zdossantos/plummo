import { test, expect } from './fixture.mjs';

// A round must finish even when players miss turns. The first interaction
// exercises real controls, then inactive players deliberately let clocks expire.
const minimum = {
    quiz: 2,
    blind_test: 2,
    phrase: 3,
    drawing: 2,
    bluff: 3,
    tribunal: 3,
    mini_games: 2,
    chain: 4,
    impostor: 4,
    social: 3,
    affinity: 3,
};
for (const [type, min] of Object.entries(minimum)) {
    const extended = process.env.E2E_EXTENDED === '1';
    const sizes = extended
        ? Array.from({ length: 9 - min }, (_, i) => min + i)
        : [min, 8];
    for (const format of extended ? ['standard', 'compact'] : ['standard']) {
        for (const size of sizes) {
            test(
                '[' +
                    format +
                    '] ' +
                    type +
                    ' reaches the same results on ' +
                    size +
                    ' phones and TV with missed turns',
                async ({ party }) => {
                    const { tv, phones } = await party.open(size);
                    if (type === 'blind_test') {
                        await tv
                            .getByRole('button', { name: 'Enable sound' })
                            .click();
                        await expect
                            .poll(
                                async () =>
                                    (await party.state()).room.audioReady,
                            )
                            .toBe(true);
                    }
                    await party.start(type);
                    const screens = [tv, ...phones];
                    await Promise.all(
                        screens.map((p) =>
                            expect(p.getByTestId('game-play')).toBeVisible(),
                        ),
                    );
                    if (type === 'drawing') {
                        await phones[0]
                            .getByTestId('drawing-word')
                            .first()
                            .click();
                        await expect(
                            tv.getByTestId('drawing-board'),
                        ).toBeVisible();
                    }
                    if (['quiz', 'blind_test'].includes(type)) {
                        if (type === 'blind_test')
                            await expect
                                .poll(() =>
                                    tv
                                        .locator('audio')
                                        .first()
                                        .evaluate(
                                            (a) =>
                                                !a.paused && a.currentTime > 0,
                                        ),
                                )
                                .toBe(true);
                        await phones[0]
                            .locator(
                                '.game-choice[data-answer="0"] > button:first-child',
                            )
                            .click();
                        await expect(
                            phones[0].getByText('Answer saved.'),
                        ).toBeVisible();
                    }
                    if (['bluff', 'phrase'].includes(type)) {
                        await Promise.all(
                            phones.map(async (p, i) => {
                                const input = p.locator(
                                    type === 'bluff'
                                        ? '#bluff-draft'
                                        : '#phrase-suffix',
                                );
                                await input.fill('My original ending ' + i);
                                await input
                                    .locator('xpath=ancestor::form')
                                    .locator('button[type=submit]')
                                    .click();
                            }),
                        );
                        await expect
                            .poll(async () => (await party.state()).game.phase)
                            .not.toBe('writing');
                    }
                    let { game } = await party.state();
                    const id = game.id;
                    for (
                        let step = 0;
                        step < 80 && game.phase !== 'results';
                        step++
                    ) {
                        expect(['paused', 'waiting']).not.toContain(game.phase);
                        game = (await party.advance({ refresh: false })).game;
                        expect(game.id).toBe(id);
                    }
                    expect(game.phase).toBe('results');
                    await party.sync();
                    await expect(
                        tv.locator('.game-results-scene'),
                    ).toBeVisible();
                    const scores = Object.values(game.scores).sort(
                        (a, b) => b - a,
                    );
                    expect(scores).toHaveLength(size);
                    const cutoff = scores[Math.min(size, 3) - 1];
                    const count =
                        type === 'chain'
                            ? 0
                            : scores.filter((score) => score >= cutoff).length;
                    const selector =
                        '.podium-name, .shared-ranking .ranked-name';
                    const top = tv.locator(selector);
                    await expect(top).toHaveCount(count);
                    const names = await top.allTextContents();
                    await Promise.all(
                        screens.map(async (p) => {
                            await expect(
                                p.locator('.game-results-scene'),
                            ).toBeVisible();
                            await expect(
                                p.locator(
                                    p === tv
                                        ? selector
                                        : `.final-ranking li:nth-child(-n+${count}) .truncate`,
                                ),
                            ).toHaveText(names);
                        }),
                    );
                },
            );
        }
    }
}
