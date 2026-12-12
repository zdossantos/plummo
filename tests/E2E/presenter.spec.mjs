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
    await tv.route('**/screen/*', (route) =>
        route.continue({
            headers: {
                ...route.request().headers(),
                'accept-language': 'fr-FR',
            },
        }),
    );
    await tv.reload();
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
