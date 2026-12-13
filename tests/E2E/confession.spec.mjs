import { test, expect } from './fixture.mjs';

test('Confessional shares only submitted stories, then reveals the author', async ({
    party,
}) => {
    const {
        tv,
        phones: [author, guesser, other],
    } = await party.open(3);
    await party.start('confession');
    await author.locator('#mini-text').fill('Pineapple pizza');
    await author.getByRole('button', { name: 'Share my answer' }).click();
    await guesser.locator('#mini-text').fill('Private draft');
    await guesser.getByRole('button', { name: 'Pass', exact: true }).click();
    await guesser.getByRole('button', { name: 'Pass?', exact: true }).click();
    await party.sync();
    await expect(tv.locator('.mini-secret')).toHaveCount(0);
    await other.getByRole('button', { name: 'Pass', exact: true }).click();
    await party.sync();
    await expect(tv.locator('.mini-secret')).toHaveText('Pineapple pizza');
    await expect(tv.locator('.game-choice.correct')).toHaveCount(0);
    await expect(author.locator('[data-mini-choice="0"]')).toBeDisabled();
    await guesser.locator('[data-mini-choice="0"]').click();
    await other.locator('[data-mini-choice="1"]').click();
    await party.sync();
    await expect(tv.locator('.game-choice.correct')).toContainText('Camille');
    await expect(tv.getByText('Private draft')).toHaveCount(0);
});
