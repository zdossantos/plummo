import { test, expect } from './fixture.mjs';

// PCM mono WAV, decoded by the real Web Audio context. No voice pack needed.
function tone(seconds) {
    const rate = 8000;
    const bytes = seconds * rate;
    const wav = Buffer.alloc(44 + bytes);
    wav.write('RIFF');
    wav.writeUInt32LE(36 + bytes, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate, 28);
    wav.writeUInt16LE(1, 32);
    wav.writeUInt16LE(8, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(bytes, 40);
    for (let i = 0; i < bytes; i++)
        wav[44 + i] = 128 + 12 * Math.sin((2 * Math.PI * 330 * i) / rate);
    return wav;
}

async function frenchScreen(tv) {
    await tv.route('**/screen/*', (route) =>
        route.continue({
            headers: {
                ...route.request().headers(),
                'accept-language': 'fr-FR',
            },
        }),
    );
    await tv.reload();
}

test('@quick French presenter speaks on TV during a two-player quiz and remembers mute', async ({
    party,
}) => {
    const { tv, phones } = await party.open(2);
    const settings = tv.getByTestId('presenter-settings');
    const caption = tv.getByTestId('presenter-caption');
    const sound = tv.locator('.sound-controls button');
    const level = tv.getByTestId('presenter-level');
    const volume = tv.getByTestId('presenter-volume');
    const text = 'Le quiz commence !';
    const requests = [];
    await tv.route('**/audio/presenter/fr/manifest.json', (route) =>
        route.fulfill({ json: { FR050: { text, durationMs: 5000 } } }),
    );
    await tv.route('**/audio/presenter/fr/*.mp3', (route) => {
        requests.push(new URL(route.request().url()).pathname);
        return route.fulfill({ contentType: 'audio/wav', body: tone(5) });
    });
    await frenchScreen(tv);
    await expect(settings).toBeVisible();
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await party.start('quiz');
    await expect(caption).toHaveText(text);
    await expect(tv.getByTestId('presenter-avatar')).toBeVisible();
    await settings.click();
    await volume.press('ArrowLeft');
    await level.selectOption('off');
    await expect(caption).toHaveCount(0);
    await expect(volume).toBeDisabled();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    for (const phone of phones) {
        await expect(phone.getByTestId('presenter-settings')).toHaveCount(0);
        await expect(phone.getByTestId('presenter-caption')).toHaveCount(0);
    }
    await tv.reload();
    await settings.click();
    await expect(level).toHaveValue('off');
    await expect(volume).toHaveValue('0.95');
    await level.selectOption('normal');
    await tv.keyboard.press('Escape');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await Promise.all(
        phones.map((phone) =>
            phone
                .locator('.game-choice[data-answer="0"] > button:first-child')
                .click(),
        ),
    );
    await party.sync();
    await expect
        .poll(async () => (await party.state()).game.phase)
        .toBe('reveal');
    await expect(caption).toHaveCount(0);
    expect(requests).toEqual(['/audio/presenter/fr/FR050.mp3']);
});

test('Express presenter recovers from missing audio and respects reduced motion during the quiz', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    const [chief, ...guests] = phones;
    const caption = tv.getByTestId('presenter-caption');
    const avatar = tv.getByTestId('presenter-avatar');
    const text = 'À vous de jouer !';
    await tv.emulateMedia({ reducedMotion: 'no-preference' });
    await tv.route('**/audio/presenter/fr/manifest.json', (route) =>
        route.fulfill({
            json: {
                FR021: { text: 'On se prépare !', durationMs: 1500 },
                FR050: { text, durationMs: 5000 },
            },
        }),
    );
    await tv.route('**/audio/presenter/fr/FR021.mp3', (route) =>
        route.fulfill({ status: 404 }),
    );
    await tv.route('**/audio/presenter/fr/FR050.mp3', (route) =>
        route.fulfill({ contentType: 'audio/wav', body: tone(5) }),
    );
    await frenchScreen(tv);
    // Keep the real Web Audio and avatar animations, without competing
    // with software 3D rendering during the voice's 1.2 s startup window.
    const theatre = tv.locator('.paper-toggle');
    if ((await theatre.getAttribute('aria-pressed')) === 'true')
        await theatre.click();
    await expect(theatre).toHaveAttribute('aria-pressed', 'false');
    await expect(tv.getByTestId('presenter-settings')).toBeVisible();
    const sound = tv.locator('.sound-controls button');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await Promise.all([tv.waitForResponse('**/screen-presence'), party.sync()]);
    await chief.locator('[data-lobby-options]').click();
    await chief.getByTestId('party-open').click();
    await chief.getByRole('button', { name: 'Express', exact: true }).click();
    const missing = tv.waitForResponse('**/audio/presenter/fr/FR021.mp3');
    await chief.getByTestId('party-prepare').click();
    await party.sync();
    expect((await missing).status()).toBe(404);
    await expect(caption).toHaveCount(0);
    await Promise.all(
        guests.map((guest) => guest.getByTestId('party-ready').click()),
    );
    await party.sync();
    await chief.getByTestId('party-start').click();
    await party.sync();
    await expect(caption).toHaveText(text);
    const pose = avatar.locator('[data-plummo-part="pose"]');
    const mouth = avatar.locator('[data-plummo-part="mouth"]');
    const brow = avatar.locator('[data-plummo-part="brow-right"]');
    await expect(pose).toHaveCSS('animation-name', 'plummo-boing');
    await expect(avatar).toHaveAttribute('data-expression', 'curious');
    await expect(mouth).not.toHaveCSS('transform', 'none');
    await tv.emulateMedia({ reducedMotion: 'reduce' });
    await expect(pose).toHaveCSS('animation-name', 'none');
    await expect(mouth).toHaveCSS('transform', 'none');
    await expect(brow).toHaveCSS('rotate', '15deg');
    await expect(caption).toHaveText(text);
    await Promise.all(
        phones.map((phone) =>
            phone
                .locator('.game-choice[data-answer="0"] > button:first-child')
                .click(),
        ),
    );
    await party.sync();
    await expect
        .poll(async () => (await party.state()).game.phase)
        .toBe('reveal');
    await expect(caption).toHaveCount(0);
});

test('A shared wrong quiz answer gets a specific reaction once on TV', async ({
    party,
}) => {
    const { tv, phones } = await party.open(2);
    const caption = tv.getByTestId('presenter-caption');
    const text = 'Même piège pour tout le monde !';
    const path = '**/audio/presenter/fr/FR465.mp3';
    await tv.route('**/audio/presenter/fr/manifest.json', async (route) => {
        const real =
            process.env.PRESENTER_PACK === '1'
                ? (await (await route.fetch()).json()).FR465
                : null;
        if (!real)
            await tv.route(path, (r) =>
                r.fulfill({ contentType: 'audio/wav', body: tone(1.5) }),
            );
        await route.fulfill({
            json: {
                FR465: real ?? { text, durationMs: 1500 },
                FR085: { text: 'Réaction ordinaire', durationMs: 1400 },
            },
        });
    });
    await frenchScreen(tv);
    await expect(tv.getByTestId('presenter-settings')).toBeVisible();
    const sound = tv.locator('.sound-controls button');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await party.start('quiz');
    const requests = [];
    tv.on('request', (r) => {
        if (r.url().endsWith('/FR465.mp3')) requests.push(r.url());
    });
    await expect(tv.getByText(/^Question [0-9]+$/).first()).toBeVisible();
    const tvAnswer = await tv
        .locator('.game-choice')
        .filter({ has: tv.locator('.text-summary', { hasText: /^B$/ }) })
        .getAttribute('data-answer');
    await Promise.all(
        phones.map(async (phone) => {
            const answer = phone.waitForResponse(
                (r) =>
                    r.url().endsWith('/answer') &&
                    r.request().method() === 'POST',
            );
            await phone
                .locator('[data-answer="' + tvAnswer + '"] .choice-face')
                .click();
            expect((await answer).ok()).toBe(true);
        }),
    );
    // A presence request already in flight can absorb a sync event.
    // In the test environment there is no realtime broadcast.
    await expect
        .poll(
            async () => {
                await tv.evaluate(() =>
                    window.dispatchEvent(new Event('online')),
                );
                return tv.locator('.game-choice.correct').count();
            },
            { intervals: [100, 200, 300] },
        )
        .toBe(1);
    await expect(caption).toHaveText(text);
    await expect(tv.getByTestId('presenter-avatar')).toHaveAttribute(
        'data-expression',
        'surprised',
    );
    await tv.reload();
    await expect(tv.getByTestId('presenter-settings')).toBeVisible();
    await party.sync();
    await expect(caption).toHaveCount(0);
    expect(requests).toHaveLength(1);
});

test('two phones trigger a French laugh on TV and mute cuts it short', async ({
    party,
}) => {
    const { tv, phones } = await party.open(3);
    const caption = tv.getByTestId('presenter-caption');
    const path = '**/audio/presenter/fr/';
    await tv.route(path + 'manifest.json', async (route) => {
        const clip =
            process.env.PRESENTER_PACK === '1'
                ? (await (await route.fetch()).json()).FR773B
                : { text: '[Fou rire]', durationMs: 3500 };
        await route.fulfill({ json: { FR773B: clip } });
    });
    if (process.env.PRESENTER_PACK !== '1')
        await tv.route(path + 'FR773B.mp3', (route) =>
            route.fulfill({ contentType: 'audio/wav', body: tone(3.5) }),
        );
    await frenchScreen(tv);
    await expect(tv.getByTestId('presenter-settings')).toBeVisible();
    await tv.locator('.sound-controls button').click();
    await expect
        .poll(async () => (await party.state()).room.audioReady)
        .toBe(true);
    await Promise.all(
        phones.slice(0, 2).map(async (p) => {
            await p.locator('.command-trigger').click();
            await p.locator('.message-shortcut').click();
            const button = p.getByRole('button', { name: '😂', exact: true });
            await button.click();
            await expect(button).toBeDisabled();
        }),
    );
    await party.sync();
    await expect(tv.locator('.group-cheer')).toHaveCount(2);
    await expect(caption).toHaveText('[Fou rire]');
    await tv.getByTestId('presenter-settings').click();
    await tv.getByTestId('presenter-level').selectOption('off');
    await expect(caption).toHaveCount(0, { timeout: 1000 });
});
