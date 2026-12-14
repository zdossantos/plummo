import { assertButtonShape } from './buttonShape.mjs';
import { readability } from './readability.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
export async function theatre(page, css, js, cache, games) {
    const { quiz } = games;
    await page.route('**/rooms/*/qr', (r) =>
        r.fulfill({
            contentType: 'image/svg+xml',
            body: execFileSync(process.env.PHP_BINARY || 'php', [
                '-r',
                String.raw`require 'vendor/autoload.php';echo (new BaconQrCode\Writer(new BaconQrCode\Renderer\ImageRenderer(new BaconQrCode\Renderer\RendererStyle\RendererStyle(512),new BaconQrCode\Renderer\Image\SvgImageBackEnd)))->writeString('https://offline.local/join/MUSY36');`,
            ]),
        }),
    );
    const cast = [
        'Lou',
        'Alex',
        'Malo',
        'Camille',
        'Elliot',
        'Charlie',
        'Noa',
        'Gabriel',
    ].map((name, i) => ({
        name,
        id: i + 1,
        status: 'connected',
        score: 0,
        accessories: [['bow-tie', 'cap', 'round-glasses', 'beanie'][i % 4]],
        color: ['blue', 'pink', 'green', 'honey'][i % 4],
        ready: i % 2 === 1,
        rank: 1,
    }));
    const lobby = (n) => ({
        code: 'MUSY36',
        players: cast.slice(0, n),
        ranking: cast.slice(0, n),
        chiefId: 1,
        occupied: n,
        capacity: 8,
        pointTarget: null,
        gameSetup: n ? { type: 'quiz', rounds: 5, duration: 30 } : null,
    });
    const toggle = page.locator('.paper-toggle');
    const capture = async (name) => {
        if (process.env.VIEWPORT_SCREENSHOTS)
            await page.screenshot({ path: cache + '/' + name + '.png' });
    };
    for (const lang of ['fr', 'en']) {
        const width = lang === 'fr' ? 1280 : 1920;
        await page.setViewportSize({ width, height: (width * 9) / 16 });
        await page.goto('https://offline.local/');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addStyleTag({ content: css });
        await page.evaluate(
            () => (window.process = { env: { NODE_ENV: 'production' } }),
        );
        await page.addScriptTag({ content: js });
        const translations = JSON.parse(
            execFileSync(
                process.env.PHP_BINARY || 'php',
                [
                    '-r',
                    `foreach(['rooms','interface','studio','party','memories','extras','chain','social','connection','confession','tribunal'] as $name)$t[$name]=require "lang/${lang}/$name.php";echo json_encode($t);`,
                ],
                { encoding: 'utf8' },
            ),
        );
        await page.evaluate(
            ([t, r]) => {
                document.body.innerHTML = '<div id="screen"></div>';
                window.translations = t;
                window.mountScreen(r);
            },
            [translations, lobby(0)],
        );
        const qr = page.locator('.screen-join img');
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
        const stage = page.locator('.paper-stage canvas');
        await page.waitForSelector('.paper .paper-stage canvas', {
            timeout: 15000,
        });
        assert.deepEqual(await stage.evaluate((c) => [c.width, c.height]), [
            width,
            (width * 9) / 16,
        ]);
        const lights = page.locator('.lobby-light');
        assert.equal(await lights.count(), 2);
        const positions = () =>
            lights.evaluateAll((els) =>
                els.map((el) => getComputedStyle(el).transform),
            );
        assert.equal(
            await lights.first().evaluate((el) => el.getAnimations().length),
            0,
        );
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForTimeout(1100);
        const first = await positions();
        await page.evaluate((room) => window.snapshot(room), lobby(0));
        await page.waitForTimeout(180);
        const second = await positions();
        assert.ok(second.every((position, i) => position !== first[i]));
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const before = await qr.boundingBox();
        await capture(lang + '-3d');
        await toggle.click();
        assert.equal(await page.locator('.paper-stage').count(), 0);
        assert.equal((await qr.boundingBox()).width, before.width);
        await capture(lang + '-2d');
        await toggle.click();
        await page.waitForSelector('.paper-stage canvas', { timeout: 15000 });
        const sound = page.locator('.sound-controls button');
        assert.equal(await sound.getAttribute('aria-pressed'), 'false');
        if (lang === 'fr') {
            await page.evaluate(() => {
                const start = AudioBufferSourceNode.prototype.start;
                window.stageSounds = [];
                window.bonusStarts = 0;
                AudioBufferSourceNode.prototype.start = function (...args) {
                    if (args.length === 3) window.stageSounds.push(args[1]);
                    if (!this.loop && !args.length) window.bonusStarts++;
                    return start.apply(this, args);
                };
            });
            await sound.click();
            await page
                .locator('.sound-controls button[aria-pressed=true]')
                .waitFor();
        }
        for (const n of [1, 4, 8]) {
            await page.evaluate((r) => window.snapshot(r), lobby(n));
            if (lang === 'fr' && n === 1) {
                await page.waitForFunction(() => window.stageSounds.length > 0);
                assert.equal(
                    await page.evaluate(() => window.stageSounds.length),
                    1,
                );
            }
            assert.equal(await page.locator('[data-dock-player]').count(), n);
            assert.equal(
                await page.locator('[data-dock-player][data-ready]').count(),
                Math.floor(n / 2),
            );
            assert.equal(await page.locator('.paper-stage canvas').count(), 1);
            const bounds = await page
                .locator('.player-character')
                .evaluateAll((nodes) =>
                    nodes.map((el) => el.getBoundingClientRect().toJSON()),
                );
            assert.ok(
                bounds.every(
                    (b) =>
                        b.x >= 0 &&
                        b.right <= width &&
                        b.bottom < (width * 9) / 16,
                ),
            );
            if (n < 8)
                assert.ok(
                    bounds[0].x > (await qr.boundingBox()).x + before.width,
                );
            await capture(lang + '-' + n);
        }
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.evaluate((room) => window.snapshot(room), {
            ...lobby(8),
            gameSetup: null,
            players: cast.map((p) => ({
                ...p,
                chat: {
                    message: '😀'.repeat(80),
                    expiresAt: Number.MAX_SAFE_INTEGER,
                },
            })),
        });
        const bubbles = page.locator('.chat-bubble');
        assert.equal(await bubbles.count(), 8);
        const gaps = await bubbles.evaluateAll((nodes) => {
            for (const node of nodes)
                node.parentElement.dataset.act = 'welcome';
            // Sample the jump at its apex, independent of runner speed.
            for (const animation of document.getAnimations()) {
                if (animation.animationName !== 'cast-hop') continue;
                animation.pause();
                animation.currentTime = 325;
            }
            return nodes.map(
                (node) =>
                    node.parentElement
                        .querySelector('.cast-star')
                        .getBoundingClientRect().top -
                    node.getBoundingClientRect().bottom,
            );
        });
        assert.ok(
            gaps.every((gap) => gap >= 0),
            'Lobby chat overlaps an avatar',
        );
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const r = lobby(8);
        const update = (game, connected = true) =>
            page.evaluate(
                ([r, g, c]) => window.snapshot(r, g, c),
                [r, game, connected],
            );
        await readability(page, update, games);
        await toggle.click();
        await readability(page, update, games);
        await update(null);
        await toggle.click();
        await page.waitForSelector('.paper .paper-stage canvas', {
            timeout: 15000,
        });
        const participants = cast.map((p) => p.id);
        const party = {
            id: 'a',
            mode: 'duel',
            phase: 'ready',
            ready: [2],
            rivals: [1, 2],
            choice: 'quiz',
            program: ['quiz'],
            step: 0,
            scores: {},
            race: {},
            options: [],
            reveals: [],
            deadline: 120,
        };
        await page.evaluate((r) => window.snapshot(r), { ...lobby(2), party });
        await page.locator('[data-testid=duel-invitation]').waitFor();
        await page.evaluate((r) => window.snapshot(r), {
            ...r,
            party: {
                ...party,
                mode: 'express',
                phase: 'break',
                interlude: 'wave',
            },
        });
        await page.locator('[data-testid=interlude]').waitFor();
        await page.evaluate((r) => window.snapshot(r), {
            ...r,
            party: {
                ...party,
                phase: 'break',
                duel: {
                    stage: 'predict',
                    kind: 'reflex',
                    reason: 'challenge',
                    twist: 'classic',
                    pair: [1, 3],
                },
            },
        });
        await page.locator('[data-testid=duel]').waitFor();
        assert.equal(await page.locator('[data-duelist]').count(), 2);
        assert.equal(
            await page.locator('[data-duelist] .cast-star:visible').count(),
            0,
        );
        assert.equal(await page.locator('.faceoff figure:visible').count(), 2);
        await capture(lang + '-duel');
        const variants = [
            games.blind,
            {
                ...games.drawing,
                round: {
                    ...games.drawing.round,
                    canvasHeight: lang === 'fr' ? 1000 : 600,
                },
            },
            games.phraseVoting,
            games.mini,
            games.countReveal,
            games.tribunalVoting,
            games.bluffWriting,
            games.bluffVoting,
            games.social,
            { ...games.affinity, phase: 'selecting' },
            games.affinity,
            {
                ...games.affinity,
                phase: 'reveal',
                round: { ...games.affinity.round, solution: 2 },
            },
            games.impostor,
            games.chainwriting,
            games.chainreveal,
            ...['connection', 'confession'].map((type) => ({
                ...games.mini,
                type,
                round: {
                    ...games.mini.round,
                    trial: type === 'connection' ? 'connection' : 'author',
                    participants,
                    teams: type === 'connection' ? [] : [[1, 2]],
                    text: null,
                },
            })),
        ];
        for (let game of variants) {
            await update({ ...game, me: null, bonuses: undefined });
            assert.equal(
                await page.locator('.paper-stage').getAttribute('data-scene'),
                'quiet',
                game.type,
            );
            if (game.round.trial === 'count') {
                assert.equal(
                    await page
                        .locator('.mini-house')
                        .evaluate((el) => getComputedStyle(el).visibility),
                    'hidden',
                );
                assert.equal(
                    await page.locator('.mini-house-residents svg').count(),
                    8,
                );
            }
            if (game.type === 'affinity') {
                await assertButtonShape(page, '.social-card');
                const portrait = await page
                    .locator('.affinity-portrait')
                    .boundingBox();
                assert.ok(portrait && portrait.width > 100);
                const cards = await page
                    .locator('.social-card')
                    .evaluateAll((elements) =>
                        elements.map((el) =>
                            el.getBoundingClientRect().toJSON(),
                        ),
                    );
                assert.equal(cards.length, 4);
                for (const card of cards)
                    assert.ok(
                        card.right <= portrait.x ||
                            card.left >= portrait.x + portrait.width,
                    );
                assert.deepEqual(
                    await page
                        .locator('.social-card.leader .affinity-answer')
                        .allTextContents(),
                    game.phase === 'reveal' ? ['Écosse'] : [],
                );
            }
            if (game === games.bluffWriting) {
                await page.locator('.bluff-wait h2').waitFor();
                assert.equal(
                    await page.locator('.bluff-cast:visible').count(),
                    0,
                );
            }
            if (game === games.phraseVoting) {
                const centers = await page
                    .locator('.phrase-scene .game-choice')
                    .evaluateAll((cards) =>
                        cards.map((card) => {
                            const b = card.getBoundingClientRect();
                            return b.x + b.width / 2;
                        }),
                    );
                assert.equal(centers.length, 3);
                assert.ok(
                    Math.abs(centers[2] - (centers[0] + centers[1]) / 2) < 2,
                );
            }
            if (game === games.chainreveal)
                assert.equal(
                    await page.locator('.chain-strip article:visible').count(),
                    4,
                );
            if (['connection', 'social', 'impostor'].includes(game.type)) {
                const seats = page.locator(
                    game.type === 'connection'
                        ? '.connection-seat'
                        : '.social-card',
                );
                const rows = await seats.evaluateAll((cards) =>
                    cards.map((card) =>
                        Math.round(card.getBoundingClientRect().top),
                    ),
                );
                assert.equal(rows.length, 8);
                assert.equal(new Set(rows).size, 2, game.type);
                assert.equal(rows.filter((y) => y === rows[0]).length, 4);
            }
            if (game.type === 'connection') {
                assert.equal(
                    await page
                        .locator('.connection-seat')
                        .first()
                        .evaluate((el) => getComputedStyle(el).backgroundColor),
                    'rgba(0, 0, 0, 0)',
                );
            }
            if (['blind_test', 'drawing', 'tribunal'].includes(game.type)) {
                assert.equal(
                    await page.locator('.paper-stage').getAttribute('data-set'),
                    game.type,
                );
                if (game.type === 'blind_test') {
                    const labels = page.locator(
                        '.game-choice .choice-face .text-summary',
                    );
                    assert.equal(await labels.count(), 8);
                    assert.ok(
                        await labels.evaluateAll((nodes) =>
                            nodes.every(
                                (el) =>
                                    el.scrollHeight <= el.clientHeight + 1 &&
                                    el.scrollWidth <= el.clientWidth + 1,
                            ),
                        ),
                    );
                }
                if (game.type === 'drawing') {
                    const artist = page.locator('.drawing-artist svg');
                    assert.equal(await artist.count(), 1);
                    assert.equal(
                        await artist.getAttribute('aria-label'),
                        'Lou',
                    );
                    await page.waitForFunction(
                        () =>
                            document
                                .querySelector('.drawing-surface')
                                .getBoundingClientRect().height >
                            innerHeight * 0.45,
                    );
                    const board = await page
                        .locator('.drawing-surface')
                        .boundingBox();
                    const actor = await artist.boundingBox();
                    assert.ok(actor.x + actor.width < board.x);

                    game = {
                        ...game,
                        me: null,
                        bonuses: undefined,
                        round: {
                            ...game.round,
                            canvas: [
                                {
                                    id: 1,
                                    color: '#3455aa',
                                    width: 20,
                                    points: [
                                        [0.1, 0.2],
                                        [0.6, 0.7],
                                    ],
                                },
                            ],
                        },
                    };
                    await update(game);
                    await page
                        .locator('.drawing-surface polyline[stroke="#3455aa"]')
                        .waitFor();
                }
                if (game.type === 'tribunal') {
                    assert.ok(await page.locator('.court-judge').isVisible());
                    const speaker = await page
                        .locator('.tribunal-character')
                        .first()
                        .boundingBox();
                    const desk = await page
                        .locator('.tribunal-lectern')
                        .first()
                        .boundingBox();
                    assert.ok(
                        speaker.y + speaker.height < desk.y - 5,
                        'Advocates should sit behind the raised edge of the desk',
                    );
                    assert.equal(
                        await page.locator('.tribunal-lectern:visible').count(),
                        2,
                    );
                    assert.equal(
                        await page.locator('.tribunal-scenery:visible').count(),
                        0,
                    );
                }
                const stand = page.locator('.drawing-artist');
                const before =
                    game.type === 'drawing' ? await stand.boundingBox() : null;
                await capture(lang + '-' + game.type);
                assert.equal(await page.locator('.studio-shutters').count(), 0);
                if (game.type === 'drawing') {
                    await update({
                        ...game,
                        me: null,
                        bonuses: undefined,
                        phase: 'reveal',
                        round: { ...game.round, word: 'Maison' },
                    });
                    assert.ok(
                        await page
                            .locator('.drawing-artist.admiring')
                            .isVisible(),
                    );
                    assert.equal(
                        await page
                            .locator(
                                '.drawing-surface polyline[stroke="#3455aa"]',
                            )
                            .count(),
                        1,
                    );
                    assert.deepEqual(
                        await stand.boundingBox(),
                        before,
                        'The artist stand should stay fixed during reveal',
                    );
                    await capture(lang + '-gallery');
                }
                if (game.type === 'tribunal') {
                    await update({
                        ...game,
                        me: null,
                        bonuses: undefined,
                        phase: 'reveal',
                        round: {
                            ...game.round,
                            counts: [2, 0],
                            votes: { 3: 0, 4: 0 },
                        },
                    });
                    const avatars = page.locator(
                        '.tribunal-character > svg:not(.tribunal-mic)',
                    );
                    assert.equal(await avatars.count(), 2);
                    for (const avatar of await avatars.all()) {
                        assert.ok(
                            (await avatar.boundingBox())?.height > 40,
                            'Advocates remain visible during verdict',
                        );
                    }
                    await capture(lang + '-verdict');
                }
            }
            assert.equal(
                await page.locator('.game-play').count(),
                1,
                game.type,
            );
        }
        await page.evaluate(
            ([room, g]) => window.snapshot(room, g),
            [
                {
                    ...r,
                    players: r.players.map((p, i) => ({
                        ...p,
                        name: 'Alexandrine' + i,
                    })),
                },
                quiz,
            ],
        );
        const labels = await page
            .locator('[data-desk] .player-name')
            .allTextContents();
        assert.equal(new Set(labels).size, 8);
        labels.forEach((name, i) => assert.ok(name.includes('e' + i)));
        await update(quiz, false);
        assert.ok(await page.locator('.room-notice').isVisible());
        assert.equal(await page.locator('.game-timer:visible').count(), 0);
        await update(quiz);
        assert.equal(await page.locator('.room-notice').count(), 0);
        assert.ok(await page.locator('.game-timer').isVisible());
        await page.locator('.game-question').waitFor();
        assert.equal(await page.locator('[data-desk]').count(), 8);
        assert.equal(await page.locator('[data-desk][data-flap]').count(), 0);
        await assertButtonShape(page, '.game-choice .choice-face');
        await capture(lang + '-quiz');
        await page.evaluate(() => window.countdown(4));
        const suspense = page.locator('.paper-stage[data-suspense]');
        assert.equal(await suspense.count(), 1);
        await update({
            ...quiz,
            bonuses: {
                ...quiz.bonuses,
                effects: [{ id: 1, kind: 'watch', expiresAt: null }],
            },
        });
        assert.equal(await suspense.count(), 0);
        await page.evaluate(() => window.countdown(30));
        const reveal = {
            ...quiz,
            phase: 'reveal',
            round: {
                ...quiz.round,
                correct: 1,
                answers: Object.fromEntries(cast.map((p) => [p.id, 1])),
            },
        };
        await update(reveal);
        assert.equal(
            await page.locator('.paper-stage').getAttribute('data-cue'),
            'perfect',
        );
        assert.equal(
            await page.locator('[data-desk][data-flap="B"]').count(),
            8,
        );
        await capture(lang + '-reveal');
        assert.ok(await page.locator('.solution-label').isVisible());
        await update(reveal, false);
        await update(reveal);
        assert.equal(
            await page.locator('.paper-stage').getAttribute('data-cue'),
            null,
        );
        await update({
            ...reveal,
            phase: 'results',
            scores: {
                ...Object.fromEntries(cast.map((p) => [p.id, 100])),
                99: 200,
            },
        });
        assert.equal(await page.locator('[data-winner]').count(), 8);
        assert.equal(
            await page
                .locator('.paper .shared-ranking [data-rank="1"]')
                .count(),
            8,
        );
        await capture(lang + '-ties');
        for (const scores of [
            { 1: 90, 2: 90 },
            { 1: 90, 2: 90, 3: 90 },
            { 1: 90, 2: 80, 3: 70, 4: 70 },
        ]) {
            await update({ ...reveal, phase: 'results', scores });
            assert.equal(
                await page.locator('.shared-ranking [data-rank]').count(),
                Object.keys(scores).length,
            );
        }
        const scores = {
            1: 21,
            2: 37,
            3: 45,
            4: 19,
            5: 14,
            6: 9,
            7: 12,
            8: 15,
        };
        r.players = r.players.map((p) => ({ ...p, score: scores[p.id] }));
        r.ranking = r.players;
        await update({
            ...reveal,
            phase: 'results',
            scores,
        });
        await capture(lang + '-podium');
        const turning = page.locator('.paper-stage[data-turning]');
        assert.equal(await turning.count(), 0);
        const steps = page.locator('.podium-step');
        const dock = await page.locator('.player-cast').boundingBox();
        assert.ok(Math.abs(dock.x + dock.width / 2 - width / 2) < 2);
        assert.equal(await steps.count(), 3);
        assert.equal(
            await steps
                .first()
                .evaluate((el) => getComputedStyle(el).backgroundColor),
            'rgba(0, 0, 0, 0)',
        );
        await update({ ...reveal, phase: 'results', scores: { 1: 21 } });
        assert.equal(await steps.filter({ visible: true }).count(), 1);
        await capture(lang + '-solo');
        if (lang === 'fr') {
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await update(reveal);
            await page.locator('.paper-stage[data-set=quiz]').waitFor();
            await page
                .locator('.studio-shutters')
                .waitFor({ state: 'detached' });
            await update({
                ...reveal,
                phase: 'results',
                scores,
            });
            await page.waitForTimeout(100);
            assert.equal(await turning.count(), 0);
            if (process.env.VIEWPORT_SCREENSHOTS) {
                await page.waitForTimeout(830);
                await capture('fr-studio');
            }
            const place = page.locator('.podium-slot-1');
            assert.equal(
                await place.evaluate(
                    (el) => getComputedStyle(el).animationName,
                ),
                'none',
            );
            await page.waitForFunction(
                () =>
                    parseFloat(
                        document
                            .querySelector('.podium-slot-1')
                            .style.getPropertyValue('--lift'),
                    ) === 0,
            );
            await capture('fr-live');
            const hold = await page.addStyleTag({
                content:
                    '.studio-shutters > div:last-child, .studio-shutters.opening > div { animation-play-state: paused !important }',
            });
            await update({
                ...games.blind,
                id: 21,
                me: null,
                bonuses: undefined,
            });
            const shutters = page.locator('.studio-shutters');
            const trailing = shutters.locator('div').last();
            // The first panel finishes on time, the second is held halfway.
            await trailing.evaluate((panel) => {
                const [animation] = panel.getAnimations();
                animation.pause();
                animation.currentTime =
                    animation.effect.getTiming().duration / 2;
            });
            await page.waitForTimeout(400);
            assert.equal(await turning.count(), 0);
            assert.ok(await page.locator('.podium-slot-1').isVisible());
            await trailing.evaluate((panel) =>
                panel.getAnimations()[0].finish(),
            );
            await page.locator('.game-question').waitFor();
            const [left, right] = await shutters
                .locator('div')
                .evaluateAll((panels) =>
                    panels.map((p) => p.getBoundingClientRect()),
                );
            assert.ok(
                left.x <= 0 && left.right >= right.x && right.right >= width,
            );
            await capture('fr-panels-closed');
            await hold.evaluate((el) => el.remove());
            await shutters.waitFor({ state: 'detached' });
            await update({
                ...games.blind,
                id: 21,
                me: null,
                bonuses: undefined,
            });
            assert.equal(await turning.count(), 0);
            await update({
                ...games.blind,
                id: 22,
                me: null,
                bonuses: undefined,
            });
            await page.waitForTimeout(100);
            assert.equal(await turning.count(), 0);
            assert.equal(await shutters.count(), 0);
            const round = { ...quiz, id: 88, me: null };
            await update({ ...round, id: 87 });
            await page.evaluate(() => window.countdown(30));
            await update(null);
            await shutters.waitFor({ state: 'detached' });
            await page.evaluate(() => (window.bonusStarts = 0));
            const at = round.deadline - 30;
            const launch = {
                ...round,
                bonuses: {
                    ...round.bonuses,
                    launches: [
                        { id: 'spark', kind: 'bolt', actorId: 1, at },
                        {
                            id: 'guard',
                            kind: 'shield',
                            actorId: 2,
                            at,
                            reaction: true,
                        },
                    ],
                },
            };
            await update(launch);
            await page
                .locator('canvas[data-props="spark guard"]')
                .waitFor({ timeout: 5000 });
            await page.waitForFunction(() => window.bonusStarts === 2, null, {
                timeout: 3000,
            });
            const bottom = await page
                .locator('.game-choice')
                .evaluateAll((cards) =>
                    Math.max(
                        ...cards.map((el) => el.getBoundingClientRect().bottom),
                    ),
                );
            const notices = await page
                .locator('.bonus-launch')
                .evaluateAll((nodes) =>
                    nodes.map((el) => el.getBoundingClientRect().top),
                );
            assert.equal(notices.length, 2);
            assert.ok(notices.every((y) => y >= bottom));
            await update(launch, false);
            await update(launch);
            assert.equal(await page.locator('.bonus-impact').count(), 0);
            assert.equal(await page.locator('canvas[data-props]').count(), 0);
            await page.emulateMedia({ reducedMotion: 'reduce' });
        }
        await page.evaluate(
            (r) =>
                window.snapshot({
                    ...r,
                    memories: {
                        awards: [
                            { kind: 'climb', ids: [1], value: 2, total: 3 },
                        ],
                    },
                }),
            r,
        );
        assert.equal(
            await page.locator('.paper-stage').getAttribute('data-scene'),
            'encore',
        );
        await capture(lang + '-encore');
        await update(null);
        assert.equal(
            await page.locator('.paper-stage').getAttribute('data-scene'),
            'forest',
        );

        await page.evaluate(() =>
            document
                .querySelector('.paper-stage canvas')
                .getContext('webgl2')
                .getExtension('WEBGL_lose_context')
                .loseContext(),
        );
        await page.locator('.paper-error').waitFor();
        assert.equal(await page.locator('.paper-stage').count(), 0);
        await toggle.click();
        await page.waitForSelector('.paper-stage canvas', { timeout: 15000 });
        await toggle.click();
        assert.equal(await page.locator('.paper-stage').count(), 0);
    }
    await page.evaluate(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type === 'webgl2'
                ? null
                : original.call(this, type, ...args);
        };
    });
    await toggle.click();
    await page.locator('.paper-error').waitFor();
    assert.equal(await page.locator('.paper-stage').count(), 0);

    await page.evaluate(() => window.closeRoom());
    for (const href of ['/host', '/guide'])
        assert.ok(await page.locator('a[href="' + href + '"]').isVisible());
}
