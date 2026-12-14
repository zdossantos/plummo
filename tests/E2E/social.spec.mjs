import { test, expect } from './fixture.mjs';

const stage = (page, type) => page.getByTestId(type + '-play');
const card = (page, index) => page.locator('.social-card').nth(index);
async function pass(page) {
    await page.locator('.command-trigger').click();
    return act(page, page.getByRole('button', { name: 'Pass', exact: true }));
}

// Inspect the actual responses used by the game. Public /state, TV and phone
// projections have distinct permissions even when running in the same room.
async function presence(page, phase, screen = false) {
    const path = screen ? '/screen-presence' : '/presence';
    // Request a full projection for this privacy check, even on unchanged polls.
    const pattern = '**' + path;
    const full = (route) =>
        route.continue({
            headers: {
                ...route.request().headers(),
                'x-plummo-revision': undefined,
            },
        });
    await page.route(pattern, full);
    const response = await page
        .waitForResponse(async (response) => {
            if (!response.url().endsWith(path) || !response.ok()) return false;
            const snapshot = await response.json().catch(() => null);
            return snapshot?.game?.phase === phase;
        })
        .finally(() => page.unroute(pattern, full));
    const data = await response.json();
    if (screen) expect(data.game.me).toBeNull();
    return data;
}

async function act(page, button, endpoint = 'answer') {
    const [response] = await Promise.all([
        page.waitForResponse(
            (r) =>
                r.url().endsWith('/' + endpoint) &&
                r.request().method() === 'POST',
        ),
        button.click(),
    ]);
    expect(response.status(), endpoint).toBe(200);
    return response.json();
}

function noBallots({ game }) {
    expect(game.round).not.toHaveProperty('votes');
    expect(game.round).not.toHaveProperty('answers');
    expect(game.round.awards).toEqual([]);
}

for (const size of [3, 8]) {
    test(
        'Secret vote keeps ballots private for ' + size + ' players',
        async ({ party }) => {
            const { tv, phones } = await party.open(size);
            await party.start('social');
            await expect(card(tv, 0)).toBeDisabled();
            const first = await act(phones[0], card(phones[0], 0));
            expect(first.game.me.answered).toBe(true);
            await expect(card(phones[0], 0)).toBeDisabled();
            const before = await presence(tv, 'voting', true);
            noBallots(before);
            expect(before.game.round.totals).toEqual([]);
            await expect(stage(tv, 'social').locator('.leader')).toHaveCount(0);

            const others = await Promise.all(
                phones
                    .slice(1)
                    .map((page, i) =>
                        i === size - 2 ? pass(page) : act(page, card(page, 0)),
                    ),
            );
            expect(new Set([first, ...others].map((r) => r.me.id)).size).toBe(
                size,
            );
            const snapshot = await party.state();
            noBallots(snapshot);
            expect(snapshot.game.me).toBeNull();
            expect(snapshot.game.phase).toBe('reveal');
            const winner = snapshot.game.round.candidates[0];
            expect(snapshot.game.round.winners).toEqual([winner]);
            expect(snapshot.game.round.totals[winner]).toBe(size - 1);
            expect(
                Object.values(snapshot.game.scores).every((v) => v === 0),
            ).toBe(true);
            for (const list of [snapshot.room.players, snapshot.room.ranking]) {
                expect(list.map((p) => p.score)).toEqual(Array(size).fill(0));
            }
            await Promise.all([
                expect(
                    stage(tv, 'social').locator('.leader strong'),
                ).toHaveText(String(size - 1)),
                expect(stage(phones[0], 'social')).toContainText('+65 points'),
            ]);
            await expect(stage(phones.at(-1), 'social')).not.toContainText(
                '+65 points',
            );
        },
    );
}

test('Affinity hides the subject’s answer and rotates after a prediction', async ({
    party,
}) => {
    const { tv, phones } = await party.open(4);
    await party.start('affinity');
    const selecting = await Promise.all(
        phones.map((p) => presence(p, 'selecting')),
    );
    const speaker = selecting.findIndex((s) => s.game.me.canVote);
    expect(selecting.filter((s) => s.game.me.canVote)).toHaveLength(1);
    expect(selecting[speaker].game.round.subject).toBe(
        selecting[speaker].me.id,
    );
    const guessers = phones.filter((_, i) => i !== speaker);
    await expect(card(guessers[0], 0)).toBeDisabled();
    const picked = await act(phones[speaker], card(phones[speaker], 2));
    expect(picked.game.phase).toBe('voting');
    const views = await Promise.all([
        presence(tv, 'voting', true),
        party.state(),
        ...guessers.map((p) => presence(p, 'voting')),
    ]);
    for (const view of views) {
        expect(view.game.round.solution).toBeNull();
        noBallots(view);
    }
    await expect(stage(tv, 'affinity').locator('.leader')).toHaveCount(0);
    await Promise.all(
        guessers.map((page, i) =>
            i === 2 ? pass(page) : act(page, card(page, 2 - i)),
        ),
    );
    const shown = await party.state();
    expect(shown.game.round.solution).toBe(2);
    expect(Object.values(shown.game.scores).filter((p) => p !== 0)).toEqual([
        65,
    ]);
    await expect(stage(tv, 'affinity').locator('.leader')).toHaveText(
        `C · ${shown.game.round.choices[2]}`,
    );
    await expect(card(guessers[0], 2)).toHaveText('C');
    const next = await party.advance();
    await party.sync();
    expect(next.game.phase).toBe('selecting');
    expect(next.game.round.subject).not.toBe(shown.game.round.subject);
    const nextIndex = selecting.findIndex(
        (s) => s.me.id === next.game.round.subject,
    );
    const skipped = await pass(phones[nextIndex]);
    expect(skipped.game.round.canceled).toBe(true);
    expect(skipped.game.scores).toEqual(shown.game.scores);
    await expect(stage(tv, 'affinity')).toContainText('Skipping this round!');
});

test('Impostor gives one phone a different word and reveals neither word on TV before the vote', async ({
    party,
}) => {
    const { tv, phones } = await party.open(4);
    await party.start('impostor');
    const [screen, ...privateViews] = await Promise.all([
        presence(tv, 'preparing', true),
        ...phones.map((p) => presence(p, 'preparing')),
    ]);
    const words = privateViews.map((view) => view.game.me.word);
    const pair = [...new Set(words)];
    expect(pair).toHaveLength(2);
    const spy = words.findIndex(
        (word) => words.filter((w) => w === word).length === 1,
    );
    expect(spy).toBeGreaterThanOrEqual(0);
    const id = privateViews[spy].me.id;
    const candidate = screen.game.round.candidates.indexOf(id);
    await Promise.all(
        phones.map(async (p, i) => {
            const word = words[i];
            expect(word).toBeTruthy();
            const secret = stage(p, 'impostor');
            await expect(secret).not.toContainText(word);
            await secret.getByRole('button', { name: 'Show my word' }).click();
            await expect(secret.locator('h1')).toHaveText(word);
            await secret
                .getByRole('button', { name: 'Hide', exact: true })
                .click();
            await expect(secret).not.toContainText(word);
            await expect(card(p, 0)).toHaveCount(0);
            expect(privateViews[i].game.round.impostor).toBeNull();
            expect(JSON.stringify(privateViews[i])).not.toContain(
                pair.find((w) => w !== word),
            );
        }),
    );
    await party.advance();
    for (const view of [
        screen,
        await party.state(),
        await presence(tv, 'voting', true),
    ]) {
        expect(view.game.round.impostor).toBeNull();
        expect(view.game.round.words).toEqual([]);
        for (const word of pair) {
            expect(JSON.stringify(view)).not.toContain(word);
            await expect(stage(tv, 'impostor')).not.toContainText(word);
        }
    }
    await Promise.all(
        phones.map((p, i) =>
            i === spy ? pass(p) : act(p, card(p, candidate)),
        ),
    );
    const reveal = await party.state();
    noBallots(reveal);
    expect(reveal.game.round.impostor).toBe(id);
    expect(reveal.game.scores[id]).toBe(0);
    expect(
        Object.values(reveal.game.scores).filter((p) => p === 65),
    ).toHaveLength(3);
    await expect(stage(tv, 'impostor').locator('.spy')).toContainText(
        privateViews[spy].me.name,
    );
    for (const word of pair)
        await expect(stage(tv, 'impostor').locator('h1')).toContainText(word);
});

const chain = (page) => stage(page, 'chain');
const send = (page) => chain(page).getByRole('button', { name: 'Pass it on' });
async function write(page, text) {
    await chain(page).getByRole('textbox').fill(text);
    return act(page, send(page), 'chain');
}

async function draw(page, index) {
    const paper = chain(page).locator('form svg[aria-label]');
    await expect(paper).toBeVisible();
    await paper.scrollIntoViewIfNeeded();
    const box = await paper.boundingBox();
    const y = box.y + (box.height * (index + 1)) / 6;
    await page.mouse.move(box.x + box.width * 0.15, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, y, { steps: 5 });
    await page.mouse.up();
    await expect(paper.locator('polyline')).toHaveCount(1);
    const [request] = await Promise.all([
        page.waitForRequest(
            (r) => r.url().endsWith('/chain') && r.method() === 'POST',
        ),
        act(page, send(page), 'chain'),
    ]);
    const { strokes } = request.postDataJSON();
    expect(strokes[0].length).toBeGreaterThan(1);
    return strokes;
}

async function noPublicChain(tv, phase) {
    const data = await presence(tv, phase, true);
    expect(data.game.round.entries).toEqual([]);
    expect(data.game).not.toHaveProperty('chains');
    expect(JSON.stringify(data)).not.toMatch(/E2E-(scene|caption)|"strokes"/);
    await expect(chain(tv)).not.toContainText('E2E-');
    await expect(chain(tv).locator('polyline,textarea')).toHaveCount(0);
}

test('Broken telephone routes private drawings clockwise and recovers from a missed step', async ({
    party,
}) => {
    const { tv, phones } = await party.open(4);
    await party.start('chain');
    const initial = await Promise.all(
        phones.map((p) => presence(p, 'writing')),
    );
    const order = initial[0].game.round.participants;
    const seats = order.map(
        (id) => phones[initial.findIndex((s) => s.me.id === id)],
    );
    expect(new Set(seats).size).toBe(4);

    // Seat 4 does not submit. Its neighbour must be able to improvise.
    await Promise.all(
        seats.slice(0, 3).map((page, i) => write(page, 'E2E-scene-' + i)),
    );
    await noPublicChain(tv, 'writing');
    const advanced = await party.advance();
    expect(advanced.game.phase).toBe('drawing');
    await party.sync();
    await Promise.all(
        seats.map(async (page, i) => {
            const prompt =
                i === 0
                    ? 'Nothing came through? Improvise!'
                    : 'E2E-scene-' + (i - 1);
            await expect(
                chain(page).locator('form details[open] > div'),
            ).toHaveText(prompt);
        }),
    );
    await noPublicChain(tv, 'drawing');
    const firstDrawings = await Promise.all(seats.map(draw));
    await noPublicChain(tv, 'answer');
    const receiving = await Promise.all(
        seats.map((page) => presence(page, 'answer')),
    );
    for (const [i, state] of receiving.entries()) {
        const previous = firstDrawings[(i + 3) % 4];
        expect(state.game.me.previous).toEqual({
            text: null,
            strokes: previous,
        });
        expect(state.game.round.entries).toEqual([]);
        expect(JSON.stringify(state)).not.toContain('E2E-scene-');
        await expect(chain(seats[i]).locator('polyline')).toHaveAttribute(
            'points',
            previous[0].join(' '),
        );
    }
    await Promise.all(seats.map((page, i) => write(page, 'E2E-caption-' + i)));
    await noPublicChain(tv, 'drawing');
    await Promise.all(
        seats.map((page, i) =>
            expect(chain(page).locator('form details[open] > div')).toHaveText(
                'E2E-caption-' + ((i + 3) % 4),
            ),
        ),
    );
    const lastDrawings = await Promise.all(seats.map(draw));
    const first = await party.state();
    expect(first.game.phase).toBe('reveal');
    expect(first.game.round.entries).toEqual([
        { player: order[0], text: 'E2E-scene-0', strokes: [] },
        { player: order[1], text: null, strokes: firstDrawings[1] },
        { player: order[2], text: 'E2E-caption-2', strokes: [] },
        { player: order[3], text: null, strokes: lastDrawings[3] },
    ]);
    const entries = chain(tv).locator('article');
    await expect(entries).toHaveCount(4);
    await expect(entries.nth(0)).toContainText('E2E-scene-0');
    await expect(entries.nth(2)).toContainText('E2E-caption-2');
    await expect(chain(tv).locator('polyline')).toHaveCount(2);
    for (let index = 1; index < 4; index++) {
        const next = await party.advance();
        expect(next.game.round.index).toBe(index);
    }
    await party.sync();
    await expect(entries.first()).toContainText('Skipped step');
    const end = await party.advance();
    expect(end.game.phase).toBe('results');
    expect(end.game.round.entries).toEqual([]);
    expect(Object.values(end.game.scores)).toEqual([0, 0, 0, 0]);
    await expect(
        tv.getByText('All chains revealed!', { exact: true }),
    ).toBeVisible();
});
