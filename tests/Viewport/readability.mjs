import { assertButtonShape } from './buttonShape.mjs';
import assert from 'node:assert/strict';

export async function readability(page, update, games) {
    const prompt = 'Un matin, à la sortie du train, '.repeat(8).slice(0, 236);
    const question = games.bluffVoting.round.question;
    const cases = [
        [
            games.phraseVoting,
            {
                prompt,
                entries: Array.from({ length: 8 }, (_, i) => ({
                    id: String(i),
                    text:
                        prompt +
                        ' ' +
                        ('Proposition ' + i + ' ').repeat(10).trim(),
                })),
            },
        ],
        [games.bluffVoting, {}],
        [games.bluffReveal, {}],
        [
            games.quiz,
            {
                question,
                choices: Array.from(
                    { length: 4 },
                    (_, i) => i + ' ' + question.slice(0, 198),
                ),
            },
        ],
        [
            games.blind,
            {
                choices: Array.from(
                    { length: 8 },
                    (_, i) => i + ' ' + question.slice(0, 195),
                ),
            },
        ],
        [games.tribunal, { question }],
        [games.countReveal, {}],
        [games.social, {}],
        [games.affinity, {}],
    ];
    for (const [game, fields] of cases) {
        await update({
            ...game,
            me: null,
            bonuses: undefined,
            round: { ...game.round, ...fields },
        });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() => resolve()),
                    ),
                ),
        );
        const issues = await page.evaluate(() => {
            const issues = [];
            const rect = (s) =>
                document.querySelector(s)?.getBoundingClientRect();
            const bottom = rect('.player-cast').top;
            for (const el of document.querySelectorAll(
                '.game-question h1,.phrase-scene h1,.tribunal-question,.bluff-question h1,.choice-face > .text-summary,.bluff-choice-text,.mini-house-residents svg,.court-judge,.social-card',
            )) {
                const b = el.getBoundingClientRect();
                if (!b.width) continue;
                if (
                    b.bottom > bottom + 1 ||
                    b.height < 10 ||
                    el.scrollHeight > el.clientHeight + 1 ||
                    el.scrollWidth > el.clientWidth + 1
                )
                    issues.push(
                        el.className.toString() +
                            ' clipped at ' +
                            innerWidth +
                            'px',
                    );
                if (
                    el.matches('.mini-house-residents svg') &&
                    b.top < rect('.mini-question').bottom
                )
                    issues.push('house over title');
                if (
                    el.matches('.court-judge') &&
                    b.top < rect('.tribunal-question').bottom
                )
                    issues.push('judge over question');
                if (
                    el.matches('.social-card') &&
                    Number(getComputedStyle(el).opacity) < 1
                )
                    issues.push('faded candidate');
                const face = el.closest('.choice-face');
                if (
                    face &&
                    (b.top < face.getBoundingClientRect().top ||
                        b.bottom > face.getBoundingClientRect().bottom)
                )
                    issues.push('text outside card');
            }
            return [...new Set(issues)];
        });
        if (game.type === 'affinity') {
            await assertButtonShape(page, '.social-card');
            const letters = await page
                .locator('.affinity-letter')
                .evaluateAll((els) =>
                    els.map((el) => getComputedStyle(el).backgroundColor),
                );
            assert.equal(new Set(letters).size, 4);
        }
        if (game.type === 'social')
            assert.equal(await page.locator('.social-card:visible').count(), 8);
        if (game.round.trial === 'count')
            assert.equal(
                await page.locator('.mini-house-residents svg:visible').count(),
                8,
            );
        if (game.type === 'phrase')
            assert.equal(
                await page
                    .locator('.choice-face .text-summary')
                    .last()
                    .textContent(),
                fields.entries[7].text.slice(prompt.length + 1),
            );
        assert.deepEqual(
            issues,
            [],
            game.type + ' ' + game.phase + ' ' + issues.join(', '),
        );
    }
}
