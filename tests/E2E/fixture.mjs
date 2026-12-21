import { test as base, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
const names = [
    'Camille',
    'Alex',
    'Morgan',
    'Robin',
    'Sam',
    'Leo',
    'Mia',
    'Max',
];
export { expect };
export const test = base.extend({
    party: async ({ browser, request }, use, info) => {
        const pages = [];
        const failures = [];
        let current;
        async function device(name, width, height) {
            const recordVideo =
                process.env.E2E_VIDEO === '1' &&
                !Number(process.env.E2E_MINUTES)
                    ? {
                          dir: info.outputPath('devices'),
                          size: {
                              width: Math.floor(width / 2),
                              height: Math.floor(height / 2),
                          },
                      }
                    : undefined;
            const context = await browser.newContext({
                viewport: { width, height },
                recordVideo,
            });
            const page = await context.newPage();
            pages.push({ name, page });
            page.on('pageerror', (e) => failures.push(name + ': ' + e.message));
            page.on('response', (r) => {
                if (r.status() >= 500 || r.status() === 429)
                    failures.push(
                        name +
                            ': ' +
                            r.status() +
                            ' ' +
                            new URL(r.url()).pathname,
                    );
            });
            return page;
        }
        async function connect(code, name) {
            const page = await device(
                name,
                ...(info.title.includes('[compact]') ? [320, 568] : [390, 844]),
            );
            await page.goto('/join/' + code);
            await page.locator('#player-name').fill(name);
            await page.getByText('Enter the room', { exact: true }).click();
            await expect(page.locator('.phone-status')).toContainText(name);
            return page;
        }
        async function state() {
            const r = await request.get('/rooms/' + current.code + '/state');
            expect(r.ok()).toBeTruthy();
            return r.json();
        }
        async function sync() {
            await Promise.all(
                [current.tv, ...current.phones]
                    .filter(
                        (p) => !p.isClosed() && !p.url().startsWith('about:'),
                    )
                    .map((p) =>
                        p.evaluate(() =>
                            window.dispatchEvent(new Event('online')),
                        ),
                    ),
            );
        }
        async function open(count) {
            return test.step(
                'Open TV and connect ' + count + ' players',
                async () => {
                    const tv = await device(
                        'TV',
                        ...(info.title.includes('[compact]')
                            ? [1024, 768]
                            : [1280, 720]),
                    );
                    await tv.goto('/host');
                    await expect(tv).toHaveURL(/\/screen\//);
                    const code = new URL(tv.url()).pathname.split('/').pop();
                    const chief = await connect(code, names[0]);
                    await expect(
                        chief.locator('[data-lobby-options]'),
                    ).toBeVisible();
                    const phones = [
                        chief,
                        ...(await Promise.all(
                            names.slice(1, count).map((n) => connect(code, n)),
                        )),
                    ];
                    current = { tv, phones, code };
                    await expect
                        .poll(async () => (await state()).room.occupied)
                        .toBe(count);
                    await sync();
                    return current;
                },
            );
        }
        async function join(name) {
            const phone = await connect(current.code, name);
            current.phones.push(phone);
            return phone;
        }
        async function start(type) {
            await test.step('Select and start ' + type, async () => {
                const [chief, ...guests] = current.phones;
                if (type !== (await state()).room.gameSetup?.type) {
                    await chief.locator('[data-lobby-options]').click();
                    await chief.locator('[data-choose-game]').click();
                    await chief
                        .locator('[data-game-option="' + type + '"]')
                        .click();
                }
                await expect
                    .poll(async () => (await state()).room.gameSetup?.type)
                    .toBe(type);
                // The chief can still see a solo lobby after the server lists
                // everyone. Joining enables bonuses and queues another save.
                await expect(
                    chief.locator('.readiness-actions .lobby-players > li'),
                ).toHaveCount(current.phones.length);
                await expect(chief.locator('.setup-board')).toHaveAttribute(
                    'aria-busy',
                    'false',
                );
                const revision = (await state()).room.setupRevision;
                await sync();
                await Promise.all(
                    guests.map(async (guest) => {
                        await expect(
                            guest.locator('.readiness-actions'),
                        ).toHaveAttribute(
                            'data-setup-revision',
                            String(revision),
                        );
                        await guest.locator('[data-ready]').click();
                        await expect(
                            guest.locator('[data-ready]'),
                        ).toContainText('Ready · Cancel');
                    }),
                );
                await sync();
                await chief.locator('.setup-launch').click();
                await expect
                    .poll(async () => (await state()).game?.type)
                    .toBe(type);
                await sync();
            });
        }
        async function advance({ refresh = true } = {}) {
            const { stdout } = await exec('php', [
                'tests/E2E/control.php',
                'advance',
                current.code,
            ]);
            if (refresh) await sync();
            return JSON.parse(stdout);
        }
        try {
            await exec('php', ['tests/E2E/control.php', 'new-session']);
            await use({ open, join, start, state, sync, advance });
            expect(failures).toEqual([]);
        } finally {
            if (info.status !== info.expectedStatus || failures.length) {
                await info.attach('errors', {
                    body: JSON.stringify(failures),
                    contentType: 'application/json',
                });
                await Promise.all(
                    pages
                        .filter(({ page }) => !page.isClosed())
                        .map(async ({ name, page }) => {
                            const body = await page
                                .screenshot({ timeout: 2000 })
                                .catch(() => null);
                            if (body)
                                await info.attach(name, {
                                    body,
                                    contentType: 'image/png',
                                });
                        }),
                );
            }
            await Promise.all(
                pages.map(async ({ name, page }) => {
                    const video = page.video();
                    await page.context().close();
                    if (video) {
                        if (
                            info.status !== info.expectedStatus ||
                            failures.length
                        )
                            await info.attach(name + '-video', {
                                path: await video.path(),
                                contentType: 'video/webm',
                            });
                        await video.delete();
                    }
                }),
            );
        }
    },
});
