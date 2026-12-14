import { assertButtonShape } from './buttonShape.mjs';
import { theatre } from './theatre.mjs';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const root = process.cwd();
const cache = root + '/node_modules/.cache/plummo-viewport';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
page.setDefaultTimeout(5000);
const errors = [];
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
});
await page.route('https://offline.local/**', async (r) => {
    if (r.request().url() === 'https://offline.local/') {
        await r.fulfill({ contentType: 'text/html', body: '<div></div>' });
        return;
    }
    const path = root + '/public' + new URL(r.request().url()).pathname;
    try {
        await r.fulfill({
            body: fs.readFileSync(path),
            contentType: path.endsWith('.mp3')
                ? 'audio/mpeg'
                : path.endsWith('.svg')
                  ? 'image/svg+xml'
                  : 'font/ttf',
        });
    } catch {
        await r.abort();
    }
});
page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
});
await page.goto('https://offline.local/');
const css = fs.readFileSync(cache + '/plummo.css', 'utf8'),
    js = fs.readFileSync(cache + '/layout.js', 'utf8');
const translations = JSON.parse(
    execFileSync(
        process.env.PHP_BINARY || 'php',
        [
            '-r',
            `echo json_encode(['rooms'=>require '${root}/lang/en/rooms.php','interface'=>require '${root}/lang/en/interface.php']);`,
        ],
        { encoding: 'utf8' },
    ),
);
const bonuses = {
    enabled: true,
    inventory: [
        { id: '1', kind: 'shield' },
        { id: '2', kind: 'bolt' },
    ],
    pending: { id: '3', kind: 'soap' },
    effects: [],
    canUse: true,
    receipts: [],
    launches: [],
};
const base = {
    id: 1,
    settings: { rounds: 5, duration: 60 },
    scores: {},
    exhausted: false,
    targetReached: false,
    deadline: 145,
    bonuses,
    round: { number: 1, total: 5, awards: {} },
    me: { eligible: true, answered: false, choice: null, points: 0 },
};
const question =
    'Quel personnage accompagne les voyageurs dans cette aventure et les aide à retrouver leur chemin à travers la forêt ?';
const games = {
    quiz: {
        ...base,
        type: 'quiz',
        phase: 'answer',
        round: {
            ...base.round,
            question,
            audio: null,
            choices: Array(4).fill(
                'Un petit personnage qui accompagne les voyageurs et les aide à retrouver leur chemin.',
            ),
            correct: null,
        },
    },
    blind: {
        ...base,
        type: 'blind_test',
        phase: 'answer',
        round: {
            ...base.round,
            question: 'Écoute et reconnais la chanson',
            audio: null,
            choices: Array(8).fill('Une chanson très connue'),
            correct: null,
        },
    },
    drawing: {
        ...base,
        type: 'drawing',
        phase: 'drawing',
        round: {
            ...base.round,
            tour: 1,
            word: null,
            artistId: 1,
            guesses: [{ playerId: 2, text: null, found: true }],
            awards: { 1: 32, 2: 100 },
            canvas: [],
            canvasHeight: 1000,
            revision: 1,
        },
        me: {
            eligible: true,
            canDraw: true,
            word: 'Chocolat',
            canGuess: false,
            found: false,
            canSkip: false,
        },
    },
    phrase: {
        ...base,
        type: 'phrase',
        phase: 'writing',
        round: {
            ...base.round,
            prompt: 'Le serveur nous a expliqué que le plat du jour était tellement exceptionnel que',
            entries: [],
        },
        me: { eligible: true, draft: '', submitted: false },
    },
    mini: {
        ...base,
        type: 'mini_games',
        phase: 'answer',
        round: {
            ...base.round,
            trial: 'hide',
            question:
                'Trouve le Plummo vert avec cet accessoire : Tricorne pirate.',
            choices: Array.from({ length: 12 }, (_, i) => String(i + 1)),
            correct: null,
            scene: null,
            scenePhase: 'answer',
            observeDuration: 0,
            elapsed: 0,
        },
        me: { ...base.me, authorNumber: null },
    },
};
games.phraseVoting = {
    ...games.phrase,
    phase: 'voting',
    round: {
        ...games.phrase.round,
        entries: [1, 2, 3].map((id) => ({
            id: String(id),
            text: 'Pour retrouver leur chemin dans la forêt enchantée, les voyageurs demandent au petit personnage de dessiner une carte avec tous les arbres et tous les chemins.',
        })),
    },
    me: { eligible: true, voted: false, ownEntry: '1', choice: null },
};
games.tribunal = {
    ...base,
    type: 'tribunal',
    phase: 'speaking_first',
    round: {
        ...base.round,
        tour: 1,
        question:
            'Faut-il interdire les chaussettes dépareillées dans les réunions très sérieuses ?',
        advocates: [1, 2],
        speakerId: 1,
        counts: [0, 0],
        votes: {},
        canceled: false,
    },
    me: { eligible: true, canSpeak: true, canVote: false, answered: false },
};
games.tribunalVoting = {
    ...games.tribunal,
    phase: 'voting',
    round: { ...games.tribunal.round, speakerId: null },
    me: { eligible: true, canSpeak: false, canVote: true, answered: false },
};
games.countReveal = {
    ...games.mini,
    phase: 'reveal',
    round: {
        ...games.mini.round,
        trial: 'count',
        question: 'Combien de Plummos sont restés dans la maison ?',
        choices: Array.from({ length: 9 }, (_, i) => String(i)),
        correct: 8,
        scenePhase: 'reveal',
        scene: { events: [], residents: Array(8).fill('violet') },
    },
    me: { ...base.me, answered: true, choice: 8 },
};
const bluffEntries = Array.from({ length: 9 }, (_, i) => ({
    id: `bluff-${i}`,
    text: 'Une réponse de cent vingt caractères, suffisamment longue pour vérifier la lecture des propositions et leur mise en page.',
    own: i === 8,
    correct: null,
    authors: [],
    voters: [],
}));
games.bluffWriting = {
    ...base,
    type: 'bluff',
    phase: 'writing',
    round: {
        ...base.round,
        question:
            'Une définition mystérieuse demande une explication inventée et convaincante pour tromper les autres joueurs. '
                .repeat(5)
                .slice(0, 500),
        index: 0,
        entries: [],
    },
    me: {
        ...base.me,
        draft: '',
        submitted: false,
        foundTruth: false,
        canVote: false,
    },
};
games.bluffPresenting = {
    ...games.bluffWriting,
    phase: 'presenting',
    round: { ...games.bluffWriting.round, entries: bluffEntries },
};
games.bluffVoting = {
    ...games.bluffPresenting,
    phase: 'voting',
    me: { ...games.bluffWriting.me, canVote: true },
};
games.bluffReveal = {
    ...games.bluffVoting,
    phase: 'reveal',
    round: {
        ...games.bluffVoting.round,
        entries: bluffEntries.map((e, i) => ({
            ...e,
            correct: i === 0,
            authors: i === 0 ? [] : [2],
            voters: i === 0 ? [1] : [],
        })),
        awards: { 1: 65 },
    },
    me: { ...games.bluffVoting.me, points: 65 },
};
for (const type of ['social', 'affinity', 'impostor']) {
    games[type] = {
        ...base,
        type,
        phase: 'voting',
        round: {
            ...base.round,
            question,
            candidates: [1, 2, 3, 4, 5, 6, 7, 8],
            choices:
                type === 'affinity'
                    ? ['Italie', 'Portugal', 'Écosse', 'Japon']
                    : [],
            subject: 2,
            solution: null,
            impostor: null,
            words: [],
            totals: [],
            winners: [],
            canceled: false,
        },
        me: {
            ...base.me,
            canVote: true,
            word: type === 'impostor' ? 'Plage' : null,
        },
    };
}
for (const phase of ['writing', 'drawing', 'answer', 'reveal']) {
    games['chain' + phase] = {
        ...base,
        type: 'chain',
        phase,
        round: {
            ...base.round,
            number: phase === 'drawing' ? 2 : phase === 'answer' ? 3 : 1,
            total: 4,
            participants: [1, 2, 3, 4],
            index: 0,
            entries:
                phase === 'reveal'
                    ? Array.from({ length: 4 }, (_, i) => ({
                          player: i + 1,
                          text: i % 2 ? null : question,
                          strokes:
                              i % 2
                                  ? [
                                        [
                                            [10, 20],
                                            [950, 800],
                                        ],
                                    ]
                                  : [],
                      }))
                    : [],
        },
        me: {
            ...base.me,
            submitted: false,
            previous:
                phase === 'answer'
                    ? {
                          text: null,
                          strokes: [
                              [
                                  [10, 20],
                                  [950, 800],
                              ],
                          ],
                      }
                    : phase === 'drawing'
                      ? { text: question, strokes: [] }
                      : null,
        },
    };
}
games.guess = {
    ...games.drawing,
    me: { ...games.drawing.me, word: null, canDraw: false, canGuess: true },
};
const formats = [
    [568, 320],
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 664],
    [430, 740],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1280, 720],
    [1920, 1080],
];
const results = [];
for (const [width, height] of formats.filter(
    ([w, h]) =>
        !process.env.PLUMMO_VIEWPORT_FORMAT ||
        process.env.PLUMMO_VIEWPORT_FORMAT === `${w}x${h}`,
))
    for (const [mode, game] of Object.entries(games)) {
        await page.setViewportSize({ width, height });
        await page.setContent(
            '<base href="https://offline.local"><div id="app"></div>',
        );
        await page.addStyleTag({ content: css });
        await page.evaluate((t) => (window.translations = t), translations);
        await page.evaluate(
            () => (window.process = { env: { NODE_ENV: 'production' } }),
        );
        // setContent keeps window properties from the previous drawing scenario.
        await page.evaluate(() => delete window.lastLaunch);
        await page.addScriptTag({ content: js });
        await page.evaluate(
            ({ game, phone }) => window.mountLayout(game, phone),
            { game, phone: width < 1000 },
        );
        // Compare geometry using the same font metrics before and after each effect.
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(100);
        if (
            [
                'quiz',
                'blind',
                'phraseVoting',
                'bluffVoting',
                'affinity',
                'social',
            ].includes(mode)
        )
            await assertButtonShape(page, '.choice-face, .social-card');
        if (mode === 'chainanswer' && width === 320) {
            await page.evaluate((g) => window.updateGame(g), {
                ...game,
                me: { ...game.me, previous: null },
            });
            assert.equal(
                await page.locator('.chain-stage form p').textContent(),
                translations.rooms.chain_missing,
            );
            await page.evaluate((g) => window.updateGame(g), game);
        }
        if (mode === 'chaindrawing' && width <= 360) {
            const scene = page.locator('.chain-stage');
            const board = scene.locator('.touch-none');
            const send = scene.locator('button[type="submit"]');
            assert.ok((await board.boundingBox()).width >= width * 0.55);
            assert.ok(
                await send.evaluate(
                    (el) =>
                        el.getBoundingClientRect().bottom <=
                        el.closest('.chain-stage').getBoundingClientRect()
                            .bottom +
                            1,
                ),
            );
            const summary = scene.locator('summary');
            await summary.click();
            assert.ok(await scene.locator('details:not([open])').count());
            await summary.click();
        }
        const geometry = await page.evaluate(() => {
            const canvas = document
                .querySelector('[data-testid="drawing-board"]')
                ?.getBoundingClientRect();
            const space = document
                .querySelector('.drawing-space')
                ?.getBoundingClientRect();
            return {
                drawingSpace: space
                    ? { width: space.width, height: space.height }
                    : null,
                canvas: canvas
                    ? { width: canvas.width, height: canvas.height }
                    : null,
                overflow:
                    document.documentElement.scrollHeight > innerHeight + 1 ||
                    document.documentElement.scrollWidth > innerWidth + 1,
                outside: [
                    ...document.querySelectorAll(
                        'button,input,textarea,.game-choice',
                    ),
                ]
                    .filter((e) => {
                        const r = e.getBoundingClientRect();
                        return (
                            r.width &&
                            r.height &&
                            (r.top < 0 ||
                                r.bottom > innerHeight + 1 ||
                                r.left < 0 ||
                                r.right > innerWidth + 1)
                        );
                    })
                    .map((e) => e.className),
            };
        });
        results.push({ width, height, mode, ...geometry });
        assert.equal(
            geometry.overflow,
            false,
            `${mode} ${width}x${height}: page overflow`,
        );
        assert.deepEqual(
            geometry.outside,
            [],
            `${mode} ${width}x${height}: controls outside viewport`,
        );
        if (width < 1000) {
            const overlaps = await page.evaluate(() => {
                const pocket = document
                    .querySelector('.bonus-pocket')
                    ?.getBoundingClientRect();
                return [
                    ...document.querySelectorAll(
                        '.guess-sheet button, .tribunal-ballot, .controller-answers button, .phrase-scene button[type=submit]',
                    ),
                ]
                    .filter((el) => {
                        const r = el.getBoundingClientRect();
                        return (
                            r.width &&
                            ((!el.disabled && r.height < 40) ||
                                (pocket && r.bottom > pocket.top))
                        );
                    })
                    .map((el) => el.className);
            });
            assert.deepEqual(
                overlaps,
                [],
                mode + ' ' + width + ' short or covered by inventory',
            );
            const covered = await page.evaluate(() => {
                const menu = document
                    .querySelector('.command-trigger')
                    .getBoundingClientRect();
                return [
                    ...document.querySelectorAll(
                        '.game-phase-bar > p:first-child, .game-question h1, [data-testid="drawing-word"]',
                    ),
                ]
                    .filter((element) => {
                        const rect = element.getBoundingClientRect();
                        return (
                            rect.width &&
                            rect.height &&
                            rect.left < menu.right &&
                            rect.right > menu.left &&
                            rect.top < menu.bottom &&
                            rect.bottom > menu.top
                        );
                    })
                    .map((element) => element.textContent.trim());
            });
            assert.deepEqual(
                covered,
                [],
                `${mode} ${width}x${height}: Menu overlaps game text`,
            );
        }
        if (width < 600 && height > 450) {
            const hud = await page.evaluate(() => {
                const rect = (selector) => {
                    const r = document
                        .querySelector(selector)
                        ?.getBoundingClientRect();
                    return r
                        ? { left: r.left, top: r.top, bottom: r.bottom }
                        : null;
                };
                const controls = [
                    ...document.querySelectorAll(
                        '.bonus-object,.bonus-pending,.command-trigger',
                    ),
                ];
                return {
                    bonus: rect('.bonus-object'),
                    menu: rect('.command-trigger'),

                    timer: rect('.game-timer'),
                    blocked: controls
                        .filter((e) => {
                            const r = e.getBoundingClientRect();
                            const hit = document.elementFromPoint(
                                r.x + r.width / 2,
                                r.y + r.height / 2,
                            );
                            return !hit || !e.contains(hit);
                        })
                        .map((e) => e.className),
                };
            });
            assert.deepEqual(
                hud.blocked,
                [],
                `${mode} ${width}x${height}: blocked HUD controls`,
            );
            if (mode === 'tribunal') {
                assert.equal(
                    hud.bonus,
                    null,
                    'The speaking phase has no playable items',
                );
            } else {
                assert.ok(
                    hud.menu.bottom <= hud.bonus.top,
                    mode + ': controls above the inventory',
                );
                if (hud.timer)
                    assert.ok(
                        hud.timer.bottom <= hud.bonus.top,
                        mode + ': clock above inventory',
                    );
            }
        }
        if (mode === 'impostor' && width < 1000) {
            await page.evaluate(
                (g) => window.updateGame({ ...g, phase: 'preparing' }),
                game,
            );
            const secret = page.locator('.controller-story');
            assert.equal(await page.locator('.bonus-pocket').count(), 0);
            assert.ok(!(await secret.innerText()).includes(game.me.word));
            await secret.locator('button').click();
            assert.ok((await secret.innerText()).includes(game.me.word));
            await secret.locator('button').click();
            assert.ok(!(await secret.innerText()).includes(game.me.word));
            await page.evaluate((g) => window.updateGame(g), game);
        }
        if (mode === 'countReveal' && width >= 1000) {
            const residents = page.locator('.mini-house-residents');
            assert.equal(await residents.locator('svg').count(), 8);
            const layers = await page.evaluate(() => ({
                residents: Number(
                    getComputedStyle(
                        document.querySelector('.mini-house-residents'),
                    ).zIndex,
                ),
                house: Number(
                    getComputedStyle(document.querySelector('.mini-house'))
                        .zIndex,
                ),
            }));
            assert.ok(
                layers.residents > layers.house,
                'House masks revealed residents',
            );
        }
        if (mode === 'drawing') {
            assert.ok(
                Math.abs(geometry.canvas.width - geometry.canvas.height) < 2,
                'Square drawing proportions must match the TV',
            );
        }
        if (mode === 'drawing' && width < 1000) {
            if (width >= 600 && height <= 450) {
                const pocket = await page
                    .locator('.bonus-pocket')
                    .boundingBox();
                const timer = await page.locator('.game-timer').boundingBox();
                assert.ok(
                    timer.y + timer.height <= pocket.y,
                    'Inventory covers the timer',
                );
            }

            assert.match(
                await page
                    .locator('.drawing-progress [role=status]')
                    .innerText(),
                /Alex.*1/,
            );
            assert.ok(
                geometry.canvas.height >=
                    Math.min(
                        geometry.drawingSpace.width,
                        geometry.drawingSpace.height,
                    ) -
                        2,
                `Drawing should use available height: ${width}x${height}`,
            );
            assert.ok(
                geometry.canvas.height >= (width < height ? 170 : 100),
                `Drawing canvas too short: ${width}x${height}`,
            );
            const tools = await page
                .locator('.drawing-toolbar button')
                .evaluateAll((buttons) =>
                    buttons.map((b) => {
                        const r = b.getBoundingClientRect();
                        return { x: r.x, y: r.y, w: r.width, h: r.height };
                    }),
                );
            assert.equal(tools.length, 5);
            for (let i = 0; i < tools.length; i++) {
                assert.ok(
                    tools[i].w >= 40 && tools[i].h >= 40,
                    'Toolbar touch target too small',
                );
                for (const other of tools.slice(i + 1))
                    assert.ok(
                        tools[i].x + tools[i].w <= other.x + 1 ||
                            other.x + other.w <= tools[i].x + 1 ||
                            tools[i].y + tools[i].h <= other.y + 1 ||
                            other.y + other.h <= tools[i].y + 1,
                        'Drawing toolbar overlap',
                    );
            }
            await page.locator('[data-drawing-settings]').click();
            const drawer = page.locator('.drawing-settings-drawer');
            await drawer.waitFor();
            assert.ok(
                await drawer.evaluate(
                    (el) => el.scrollHeight <= el.clientHeight + 1,
                ),
                'Drawing tools must fit without scrolling',
            );
            await page.locator('[data-drawing-color="#faf1cf"]').click();
            assert.equal(
                await page
                    .locator('[data-drawing-color="#faf1cf"]')
                    .getAttribute('aria-pressed'),
                'true',
            );
            await page
                .locator('.drawing-settings-drawer [data-slot="drawer-close"]')
                .click();
        }
        if (mode === 'quiz' || mode === 'blind') {
            if (width < 1000) {
                assert.equal(
                    await page
                        .locator(
                            '.game-question,.answer-reader,.choice-face .text-summary,[data-preview]',
                        )
                        .count(),
                    0,
                );
                assert.equal(
                    (
                        await page
                            .locator('[data-answer="0"] .choice-face')
                            .innerText()
                    ).trim(),
                    'A',
                );
            }
            const geometry = () =>
                page.locator('.game-choice').evaluateAll((cards) =>
                    cards.map((card) => {
                        const r = card.getBoundingClientRect();
                        return {
                            id: card.dataset.answer,
                            x: r.x,
                            y: r.y,
                            width: r.width,
                            height: r.height,
                            color: getComputedStyle(
                                card.querySelector('.choice-face'),
                            ).backgroundColor,
                            pattern:
                                card.querySelector('.answer-texture').innerHTML,
                        };
                    }),
                );
            const baseline = await geometry();
            for (const kind of [
                'squatter',
                'photobomb',
                'singer',
                'strike',
                'bubbles',
                'soap',
            ]) {
                await page.evaluate((g) => window.updateGame(g), {
                    ...game,
                    bonuses: {
                        ...bonuses,
                        effects: [
                            {
                                id: 'geometry-' + kind,
                                kind,
                                actorId: 2,
                                startedAt: 100,
                                expiresAt: 140,
                            },
                        ],
                    },
                });
                await page.waitForTimeout(250);
                if (width < 1000 && kind === 'bubbles') {
                    assert.ok(
                        await page.locator('.controller-score').isVisible(),
                    );
                    assert.match(
                        await page.locator('.active-effect').innerText(),
                        /Tap the bubbles/,
                    );
                }
                if (
                    ['squatter', 'photobomb', 'singer', 'strike'].includes(kind)
                )
                    assert.equal(
                        await page.locator('.bonus-visitor').count(),
                        1,
                        'Visitor effect was not rendered',
                    );
                assert.deepEqual(
                    await geometry(),
                    baseline,
                    kind +
                        ' changed answer geometry at ' +
                        width +
                        'x' +
                        height,
                );
            }
            await page.evaluate((g) => window.updateGame(g), game);
            await page.waitForTimeout(250);
            assert.deepEqual(
                await geometry(),
                baseline,
                'Expiring effects changed answer geometry',
            );
        }
        if (mode === 'quiz' && width >= 1000) {
            await page.evaluate((g) => window.updateGame(g), {
                ...game,
                bonuses: {
                    ...bonuses,
                    effects: [
                        {
                            id: 'display-reading',
                            kind: 'missing_word',
                            actorId: 2,
                            startedAt: 100,
                            expiresAt: 140,
                        },
                    ],
                },
            });
            assert.match(
                await page.locator('.game-question h1').textContent(),
                /▰▰▰▰/,
                'Mange-mot must affect the display too',
            );
            await page.evaluate((g) => window.updateGame(g), game);
        }
        if (mode === 'blind') {
            const identities = () =>
                page.locator('.game-choice').evaluateAll((cards) =>
                    Object.fromEntries(
                        cards.map((card) => [
                            card.dataset.answer,
                            {
                                color: getComputedStyle(
                                    card.querySelector('.choice-face'),
                                ).backgroundColor,
                                pattern:
                                    card.querySelector('.answer-texture')
                                        .innerHTML,
                            },
                        ]),
                    ),
                );
            const before = await identities();
            assert.equal(
                new Set(Object.values(before).map((value) => value.color)).size,
                8,
                'Eight answers must have distinct colors',
            );
            assert.equal(
                new Set(Object.values(before).map((value) => value.pattern))
                    .size,
                8,
                'Eight answers must have distinct SVG patterns',
            );
            await page.evaluate((g) => window.updateGame(g), {
                ...game,
                bonuses: {
                    ...bonuses,
                    effects: [
                        {
                            id: 'eight-dice',
                            kind: 'dice',
                            startedAt: 100,
                            expiresAt: 110,
                        },
                    ],
                },
            });
            for (const now of [100, 102, 104]) {
                await page.evaluate((now) => window.setServerNow(now), now);
                await page.waitForTimeout(450);
                assert.deepEqual(
                    await identities(),
                    before,
                    'Dice changed the color or pattern assigned to an answer',
                );
                assert.notDeepEqual(
                    await page
                        .locator('.game-choice')
                        .evaluateAll((cards) =>
                            cards.map((card) => card.dataset.answer),
                        ),
                    Array.from({ length: 8 }, (_, i) => String(i)),
                    'Dice did not move eight cards',
                );
            }
        }
        if (mode === 'quiz' && width < 1000) {
            const colors = await page
                .locator('.game-choice')
                .evaluateAll((cards) =>
                    Object.fromEntries(
                        cards.map((card) => [
                            card.dataset.answer,
                            {
                                color: card.dataset.color,
                                background:
                                    getComputedStyle(card).backgroundColor,
                            },
                        ]),
                    ),
                );
            await page.evaluate((g) => window.updateGame(g), {
                ...game,
                bonuses: {
                    ...bonuses,
                    effects: ['alphabet', 'jelly'].map((kind) => ({
                        id: kind,
                        kind,
                        startedAt: 100,
                        expiresAt: 110,
                    })),
                },
            });
            const letter = page.locator('.choice-letter').first();
            assert.deepEqual(
                await letter.evaluate((el) => [
                    getComputedStyle(el).rotate,
                    getComputedStyle(el).animationName,
                ]),
                ['180deg', 'jelly-wobble'],
            );
            await page.emulateMedia({ reducedMotion: 'reduce' });
            assert.equal(
                await letter.evaluate(
                    (el) => getComputedStyle(el).animationName,
                ),
                'none',
            );
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            const dice = {
                id: 'dice-test',
                kind: 'dice',
                startedAt: 100,
                expiresAt: 110,
            };
            await page.evaluate((g) => window.updateGame(g), {
                ...game,
                bonuses: { ...bonuses, effects: [dice] },
            });
            for (const now of [100, 102, 104]) {
                await page.evaluate((now) => window.setServerNow(now), now);
                await page.waitForTimeout(450);
                const order = await page
                    .locator('.game-choice')
                    .evaluateAll((cards) =>
                        cards.map((card) => card.dataset.answer),
                    );
                assert.notDeepEqual(
                    order,
                    ['0', '1', '2', '3'],
                    'Dice did not move cards',
                );
                const movedColors = await page
                    .locator('.game-choice')
                    .evaluateAll((cards) =>
                        Object.fromEntries(
                            cards.map((card) => [
                                card.dataset.answer,
                                {
                                    color: card.dataset.color,
                                    background:
                                        getComputedStyle(card).backgroundColor,
                                },
                            ]),
                        ),
                    );
                assert.deepEqual(
                    movedColors,
                    colors,
                    'Dice changed answer colors',
                );
            }
            const object = page.locator('[data-bonus="shield"]');
            assert.equal(
                (await object.locator('.object-label').textContent()).trim(),
                translations.rooms.bonus_shield,
            );
            await object.hover();
            await page.mouse.down();
            await page.waitForTimeout(480);
            assert.ok(await page.locator('.bonus-preview').isVisible());
            assert.ok(
                (await page.locator('.bonus-preview').innerText()).includes(
                    translations.rooms.bonus_hint_shield,
                ),
            );
            await page.mouse.up();
            assert.equal(await page.locator('.bonus-preview').count(), 0);
            assert.equal(
                await page.evaluate(() => window.lastLaunch),
                undefined,
            );
            await object.click();
            assert.equal(await page.evaluate(() => window.lastLaunch), '1');
            await page.evaluate(() => delete window.lastLaunch);
            if (width === 320) {
                await page.evaluate((g) => window.updateGame(g), {
                    ...game,
                    bonuses: {
                        ...bonuses,
                        effects: [{ ...dice, kind: 'mystery' }],
                    },
                });
                await page.locator('.bonus-mystery').first().hover();
                await page.mouse.down();
                await page.waitForTimeout(500);
                const description = await page
                    .locator('.bonus-preview')
                    .innerText();
                assert.ok(
                    description.includes(translations.rooms.bonus_hint_mystery),
                );
                assert.ok(
                    !description.includes(translations.rooms.bonus_shield),
                );
                await page.mouse.up();
                assert.equal(
                    await page.evaluate(() => window.lastLaunch),
                    undefined,
                );
            }
        }

        if (mode.startsWith('bluff')) {
            assert.ok(
                await page.locator('[data-testid="bluff-play"]').isVisible(),
            );
            const expected =
                mode === 'bluffWriting'
                    ? 0
                    : mode === 'bluffPresenting'
                      ? 1
                      : 9;
            assert.equal(
                await page.locator('.bluff-choices .game-choice').count(),
                expected,
            );
            if (mode === 'bluffWriting' && width < 1000) {
                await page.evaluate(() => {
                    window.bluffSlow = true;
                });
                const field = page.locator('#bluff-draft');
                const longBluff =
                    'Une très longue réponse à corriger 🎈 '.repeat(3);
                await field.fill(longBluff);
                assert.equal(await field.inputValue(), longBluff);
                await page.waitForTimeout(450);
                assert.ok(
                    await field.isEnabled(),
                    'Autosave disabled the editor',
                );
                assert.ok(
                    await field.evaluate((el) => document.activeElement === el),
                    'Autosave lost keyboard focus',
                );
                await field.press('End');
                await field.press('!');
                await page
                    .locator('.bluff-writing button[type=submit]')
                    .click();
                await page.waitForFunction(
                    () => window.lastBluffAction?.values.submit === true,
                );
                assert.equal(
                    await page.evaluate(
                        () => window.lastBluffAction.values.text,
                    ),
                    longBluff + '!',
                );
                await page.evaluate(() => {
                    window.bluffSlow = false;
                });
            }
            if (mode === 'bluffVoting') {
                const colors = await page
                    .locator('.bluff-choices .choice-face')
                    .evaluateAll((cards) =>
                        cards.map((c) => getComputedStyle(c).backgroundColor),
                    );
                assert.equal(
                    new Set(colors).size,
                    9,
                    'Nine distinct bluff identities',
                );
                if (width < 1000) {
                    assert.ok(
                        await page
                            .locator('[data-answer="8"] .choice-face')
                            .isDisabled(),
                        'Cannot vote for own bluff',
                    );
                    const first = page.locator(
                        '[data-answer="0"] .choice-face',
                    );
                    assert.equal((await first.innerText()).trim(), 'A');
                    await first.click();
                    assert.equal(
                        await page.evaluate(
                            () => window.lastBluffAction?.values.choice,
                        ),
                        'bluff-0',
                    );
                }
            }
        }
        if (mode === 'drawing' && width === 390) {
            const launched = {
                ...game,
                bonuses: {
                    ...bonuses,
                    launches: [
                        { id: 'my-bolt', actorId: 1, kind: 'bolt', at: 100 },
                    ],
                },
            };
            await page.evaluate((g) => window.updateGame(g), launched);
            assert.match(
                await page.locator('.bonus-launch.is-mine').innerText(),
                /You launched/,
            );
            const guessing = {
                ...game,
                me: { ...game.me, word: null, canDraw: false, canGuess: true },
            };
            await page.evaluate((g) => window.updateGame(g), guessing);
            const progress = page.locator('.guessing-progress [role=status]');
            assert.match(await progress.innerText(), /Alex/);
            assert.ok(
                await progress.evaluate(
                    (el) => el.scrollWidth <= el.clientWidth,
                ),
            );
            const field = page.locator('#drawing-guess');
            const send = page.locator('.drawing-scene button[type=submit]');
            await field.fill('arc');
            for (const visibleHeight of [null, 340, 224, null]) {
                await page.evaluate((h) => {
                    if (h)
                        Object.defineProperty(visualViewport, 'height', {
                            configurable: true,
                            get: () => h,
                        });
                    else delete visualViewport.height;
                    visualViewport.dispatchEvent(new Event('resize'));
                }, visibleHeight);
                await page.waitForFunction(
                    (h) =>
                        document.querySelector('.viewport-shell').style
                            .height ===
                        (h ?? innerHeight) + 'px',
                    visibleHeight,
                );
                const inputBox = await field.boundingBox();
                const original = await send.boundingBox();
                const clean = {
                    ...guessing,
                    round: { ...guessing.round, awards: {}, guesses: [] },
                };
                const attacked = {
                    ...guessing,
                    bonuses: {
                        ...bonuses,
                        effects: ['watch', 'bolt'].map((kind, i) => ({
                            id: String(i),
                            kind,
                            actorId: 2,
                            startedAt: 100,
                            expiresAt: 110,
                        })),
                    },
                };
                for (const snapshot of [clean, guessing, attacked, guessing]) {
                    await page.evaluate((g) => window.updateGame(g), snapshot);
                    assert.deepEqual(await field.boundingBox(), inputBox);
                    assert.deepEqual(await send.boundingBox(), original);
                    assert.equal(await field.inputValue(), 'arc');
                    assert.equal(
                        await page.evaluate(() => document.activeElement.id),
                        'drawing-guess',
                    );
                    if (snapshot === attacked) {
                        assert.equal(
                            await page.locator('.effect-line:visible').count(),
                            2,
                        );
                        await page.locator('.bonus-object').first().click();
                        assert.equal(
                            await page.evaluate(
                                () => document.activeElement.id,
                            ),
                            'drawing-guess',
                        );
                    }
                }
                const buttonBox = await send.boundingBox();
                assert.ok(buttonBox.y >= inputBox.y + inputBox.height);
                assert.equal(buttonBox.width, inputBox.width);
                assert.equal(buttonBox.x, inputBox.x);
                assert.ok(
                    buttonBox.y + buttonBox.height <= (visibleHeight ?? height),
                );
                await send.click({ trial: true });
            }
            const writing = {
                ...games.mini,
                id: 12,
                type: 'connection',
                phase: 'writing',
                round: {
                    ...games.mini.round,
                    question: 'An animal that moves slowly',
                    trial: 'connection',
                    variant: 'telepathy',
                    choices: [],
                    participants: [1, 2],
                },
                me: {
                    eligible: true,
                    submitted: false,
                    draft: '',
                    authorNumber: 1,
                },
            };
            await page.evaluate((g) => window.updateGame(g), writing);
            await page.fill('#mini-text', 'Turtle');
            const input = page.locator('#mini-text');
            assert.equal(await page.locator('.mini-writing button').count(), 1);
            assert.equal(await input.inputValue(), 'Turtle');
            await input.fill('Turtles');
            await input.fill('Turtle');
            const beforeKeyboard = await input.boundingBox();
            await page.evaluate(() => {
                Object.defineProperty(visualViewport, 'height', {
                    configurable: true,
                    get: () => 370,
                });
                visualViewport.dispatchEvent(new Event('resize'));
            });
            await page.waitForSelector('[data-keyboard]');
            assert.ok(
                Math.abs((await input.boundingBox()).y - beforeKeyboard.y) < 2,
            );
            assert.equal(
                await page.evaluate(() => document.activeElement.id),
                'mini-text',
            );
            const submit = page.locator('.mini-writing button[type=submit]');
            const box = await submit.boundingBox();
            assert.ok(box.y >= 0 && box.y + box.height <= 370);
            await submit.click({ trial: true });
            await page.evaluate(() => {
                delete visualViewport.height;
                visualViewport.dispatchEvent(new Event('resize'));
            });
            await page.waitForSelector('[data-keyboard]', {
                state: 'detached',
            });
            assert.equal(await page.inputValue('#mini-text'), 'Turtle');
            await page.evaluate((g) => window.updateGame(g), game);
        }
        if (process.env.VIEWPORT_SCREENSHOTS)
            await page.screenshot({
                path: cache + `/${mode}-${width}x${height}.png`,
            });
        await page.evaluate(() => window.unmountLayout());
    }

let preparationChecks = 0;
for (const language of ['fr', 'en']) {
    const locale = JSON.parse(
        execFileSync(
            process.env.PHP_BINARY || 'php',
            [
                '-r',
                `echo json_encode(['rooms'=>require '${root}/lang/${language}/rooms.php','interface'=>require '${root}/lang/${language}/interface.php']);`,
            ],
            { encoding: 'utf8' },
        ),
    );
    for (const [width, height] of formats.filter(
        ([w, h]) =>
            !process.env.PLUMMO_VIEWPORT_FORMAT ||
            process.env.PLUMMO_VIEWPORT_FORMAT === `${w}x${h}`,
    )) {
        for (const type of [
            'quiz',
            'blind_test',
            'drawing',
            'phrase',
            'tribunal',
            'bluff',
            'mini_games',
            'social',
            'affinity',
            'impostor',
            'chain',
            'confession',
            'connection',
        ]) {
            for (const chief of [false, true]) {
                await page.setViewportSize({ width, height });
                await page.setContent(
                    '<base href="https://offline.local"><div id="app"></div>',
                );
                await page.addStyleTag({ content: css });
                await page.evaluate((t) => {
                    window.translations = t;
                    window.process = { env: { NODE_ENV: 'production' } };
                    window.fetch = async () => ({
                        ok: true,
                        json: async () => ({
                            packs: [{ id: 1, name: 'Pack Plummo' }],
                            connectedPlayers: 8,
                            distinctSongs: 20,
                            availability: { total: 100, unseen: 100 },
                        }),
                    });
                }, locale);
                await page.addScriptTag({ content: js });
                await page.evaluate(
                    ({ type, chief }) =>
                        window.mountPreparation(type, chief, true),
                    { type, chief },
                );
                await page
                    .locator(
                        chief ? '[data-lobby-options]' : '[data-game-rules]',
                    )
                    .waitFor();
                await page.evaluate(() => document.fonts.ready);
                await page.waitForTimeout(100);
                await assertButtonShape(
                    page,
                    chief ? '[data-lobby-options]' : '[data-game-rules]',
                );
                const inside = () =>
                    page.evaluate(() => ({
                        overflow:
                            document.documentElement.scrollHeight >
                                innerHeight + 1 ||
                            document.documentElement.scrollWidth >
                                innerWidth + 1,
                        outside: [...document.querySelectorAll('button,input')]
                            .filter((e) => {
                                const r = e.getBoundingClientRect();
                                return (
                                    r.width &&
                                    r.height &&
                                    (r.top < 0 ||
                                        r.bottom > innerHeight + 1 ||
                                        r.left < 0 ||
                                        r.right > innerWidth + 1)
                                );
                            })
                            .map((e) => e.outerHTML.slice(0, 180)),
                    }));
                const before = await inside();
                assert.equal(
                    before.overflow,
                    false,
                    `Preparation ${language} ${type} ${chief} ${width}x${height} overflow`,
                );
                assert.deepEqual(
                    before.outside,
                    [],
                    `Preparation ${language} ${type} ${chief} ${width}x${height} controls outside`,
                );
                if (chief) {
                    const overlap = await page.evaluate(() => {
                        const main = document
                            .querySelector('.setup-main')
                            .getBoundingClientRect();
                        const actions = document
                            .querySelector('.readiness-actions')
                            .getBoundingClientRect();
                        return (
                            Math.min(
                                document
                                    .querySelector('.setup-details')
                                    .getBoundingClientRect().bottom,
                                main.bottom,
                            ) >
                            actions.top + 1
                        );
                    });
                    assert.equal(
                        overlap,
                        false,
                        `Preparation ${language} ${type} ${width}x${height} details overlap actions`,
                    );
                    await page.locator('[data-lobby-options]').click();
                    await page.locator('[data-settings]').click();
                    const blocked = [];
                    for (const label of await page
                        .locator('.setup-details label')
                        .all()) {
                        await label.scrollIntoViewIfNeeded();
                        if (
                            await label.evaluate((label) => {
                                const r = label.getBoundingClientRect();
                                return !label.contains(
                                    document.elementFromPoint(
                                        r.x + r.width / 2,
                                        r.y + r.height / 2,
                                    ),
                                );
                            })
                        )
                            blocked.push(await label.textContent());
                    }
                    assert.deepEqual(
                        blocked,
                        [],
                        `Preparation ${language} ${type} ${width}x${height} options blocked`,
                    );
                    await page.locator('[data-apply]').click();
                    await page.locator('[data-lobby-options]').click();
                }
                await page.locator('[data-game-rules]').click();
                await page.locator('.reader-text').waitFor();
                await page.waitForTimeout(100);
                assert.ok(
                    await page.locator('.reader-text strong').count(),
                    'Rules section labels must be bold',
                );
                assert.ok(
                    await page
                        .locator('.game-drawer')
                        .evaluate(
                            (e) =>
                                e
                                    .querySelector('[data-slot="drawer-title"]')
                                    .getBoundingClientRect().top -
                                    e.getBoundingClientRect().top <=
                                30,
                        ),
                    'Rules title must stay close to the top of the modal',
                );
                assert.equal(
                    await page.getByRole('tab').first().textContent(),
                    locale.rooms.rules_flow,
                );

                assert.deepEqual(
                    await inside(),
                    { overflow: false, outside: [] },
                    `Rules ${language} ${type} ${width}x${height}`,
                );
                if (
                    process.env.VIEWPORT_SCREENSHOTS &&
                    ((width === 320 && type === 'mini_games') ||
                        (width === 390 && type === 'quiz'))
                )
                    await page.screenshot({
                        path:
                            cache +
                            `/rules-${type}-${width}-${language}-${chief}.png`,
                    });
                const [goal, flow, play, points] =
                    locale.rooms['rules_' + type].split('\n');
                const trials =
                    type === 'mini_games'
                        ? ['memory', 'hide', 'count', 'cups', 'author'].map(
                              (trial) => locale.rooms['rules_trial_' + trial],
                          )
                        : [];
                const expected = [
                    [flow, goal].join('\n\n'),
                    [play, ...trials, points, locale.rooms.rules_clock].join(
                        '\n\n',
                    ),
                    locale.rooms.rules_bonus_overview,
                ];
                assert.equal(
                    await page.getByRole('tab').count(),
                    expected.length,
                );
                for (const [section, text] of expected.entries()) {
                    await page.getByRole('tab').nth(section).click();
                    await page.waitForTimeout(30);
                    if (
                        process.env.VIEWPORT_SCREENSHOTS &&
                        width === 390 &&
                        type === 'quiz' &&
                        language === 'fr' &&
                        chief &&
                        section === 2
                    )
                        await page.screenshot({
                            path: cache + '/rules-bonus-mobile.png',
                        });
                    assert.deepEqual(
                        await inside(),
                        { overflow: false, outside: [] },
                        `Rules tab ${section} ${language} ${type} ${width}x${height}`,
                    );
                    let read = '';
                    for (let index = 0; index < 100; index++) {
                        const reader = await page
                            .locator('.reader-text')
                            .evaluate((e) => ({
                                text: e.textContent,
                                overflow:
                                    e.scrollHeight > e.clientHeight + 1 ||
                                    e.scrollWidth > e.clientWidth + 1,
                            }));
                        assert.equal(
                            reader.overflow,
                            false,
                            `Rules reader ${language} ${type} ${width}x${height} tab ${section} page ${index + 1} overflow`,
                        );
                        read += reader.text;
                        const next = page
                            .locator('.game-drawer .page-controls button')
                            .last();
                        if (!(await next.count()) || (await next.isDisabled()))
                            break;
                        await next.click();
                    }
                    assert.equal(
                        read,
                        text,
                        `Rules ${language} ${type} tab ${section}: pagination lost text`,
                    );
                }
                await page
                    .locator('.game-drawer [data-slot="drawer-close"]')
                    .click();
                assert.equal(
                    await page.locator('[data-ready]').count(),
                    chief ? 0 : 1,
                );
                await page.evaluate(() => window.unmountLayout());
                preparationChecks++;
            }
        }
    }
}
console.log(
    `${preparationChecks} preparation and rules checks passed in French and English.`,
);
if (
    !process.env.PLUMMO_VIEWPORT_FORMAT ||
    process.env.PLUMMO_VIEWPORT_FORMAT === '1920x1080'
)
    await theatre(page, css, js, cache, games);
await browser.close();
fs.writeFileSync(cache + '/results.json', JSON.stringify(results, null, 2));
assert.deepEqual(errors, [], 'Vue rendering or console errors');
console.log(
    `${results.length} viewport checks passed across ${process.env.PLUMMO_VIEWPORT_FORMAT ? 1 : formats.length} screen formats, including drawing tools, letter choices and bonus descriptions and stable dice colors.`,
);
