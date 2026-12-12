import { test, expect } from './fixture.mjs';
test('@quick TV and two players score a quiz together', async ({ party }) => {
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
    await expect(phones[0].getByTestId('phone-points-gain')).toBeVisible();
    await expect
        .poll(async () => (await party.state()).game.phase)
        .toBe('reveal');
});
