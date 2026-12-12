import { test, expect } from './fixture.mjs';
if (process.env.PRESENTER_PACK === '1')
    test('French welcome and decoding of installed presenter clips', async ({
        page,
    }) => {
        await page.route('**/screen/*', (r) =>
            r.continue({
                headers: {
                    ...r.request().headers(),
                    'accept-language': 'fr-FR',
                },
            }),
        );
        await page.goto('/host');
        await page.reload();
        await expect(page.getByTestId('presenter-settings')).toBeVisible();
        const clips = await page.evaluate(async () => {
            const base = '/audio/presenter/fr/';
            const manifest = await (await fetch(base + 'manifest.json')).json();
            const ctx = new AudioContext();
            return Promise.all(
                Object.entries(manifest).map(async ([id, m]) => {
                    const b = await ctx.decodeAudioData(
                        await (await fetch(base + id + '.mp3')).arrayBuffer(),
                    );
                    if (Math.abs(b.duration * 1000 - m.durationMs) > 70)
                        throw Error(id);
                    return m.text;
                }),
            );
        });
        expect(clips.length).toBeGreaterThan(0);
        await page.locator('.sound-controls button').click();
        const c = page.getByTestId('presenter-caption');
        await expect(c).toBeVisible();
        expect(clips).toContain(await c.innerText());
        await expect(page.getByTestId('presenter-avatar')).toBeVisible();
        await expect(c).toHaveCount(0);
    });
