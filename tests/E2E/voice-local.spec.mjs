import { test, expect } from './fixture.mjs';

async function openFrenchScreen(page) {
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
}

async function welcome(page) {
    await page.locator('.sound-controls button').click();
    const caption = page.getByTestId('presenter-caption');
    await expect(caption).toBeVisible();
    const text = await caption.innerText();
    const avatar = page.getByTestId('presenter-avatar');
    await expect(avatar).toBeVisible();
    const movement = await avatar
        .locator('[data-plummo-part="mouth"]')
        .evaluate(async (mouth) => {
            const widths = new Set();
            const heights = new Set();
            while (mouth.isConnected) {
                const transform = getComputedStyle(mouth).transform;
                const matrix = new DOMMatrixReadOnly(
                    transform === 'none' ? undefined : transform,
                );
                widths.add(matrix.a);
                heights.add(matrix.d);
                await new Promise(requestAnimationFrame);
            }
            return { widths: widths.size, heights: heights.size };
        });
    await expect(caption).toHaveCount(0);
    return { text, ...movement };
}

if (process.env.PRESENTER_PACK === '1') {
    test('French welcome articulation and decoding of installed presenter clips', async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await openFrenchScreen(page);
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
        const { text, widths, heights } = await welcome(page);
        expect(clips).toContain(text);
        expect(widths).toBeGreaterThan(1);
        expect(heights).toBeGreaterThan(1);
    });

    test('reduced motion keeps the mouth still through the spoken welcome', async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openFrenchScreen(page);
        const { widths, heights } = await welcome(page);
        expect(widths).toBe(1);
        expect(heights).toBe(1);
    });
}
