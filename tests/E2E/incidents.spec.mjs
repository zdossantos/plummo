import { test, expect } from './fixture.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const answer = (page, index = 0) =>
    page.locator('.game-choice[data-answer="' + index + '"] > .choice-face');
const seat = (tv, name) =>
    tv
        .getByTestId('player-dock')
        .locator('.player-character')
        .filter({ hasText: name });

async function roomMenu(phone) {
    await button(phone, 'Controls').click();
    await button(phone.locator('.command-drawer'), 'Room').click();
    await expect(button(phone, 'Leave the room')).toBeVisible();
}

async function leave(phone) {
    await roomMenu(phone);
    phone.once('dialog', (dialog) => dialog.accept());
    await button(phone, 'Leave the room').click();
    await expect(button(phone, 'Return to the room')).toBeVisible();
}

async function submit(phone, index = 0) {
    const [response] = await Promise.all([
        phone.waitForResponse(
            (r) =>
                r.url().endsWith('/answer') && r.request().method() === 'POST',
        ),
        answer(phone, index).click(),
    ]);
    expect(response.status()).toBe(200);
    return response.json();
}

test('Eight independent controllers submit once each and keep their scores after reload', async ({
    party,
}) => {
    const { tv, phones } = await party.open(8);
    expect(new Set([tv, ...phones].map((page) => page.context())).size).toBe(9);
    await expect(tv.locator('.player-character')).toHaveCount(8);
    await party.start('quiz');
    const results = await Promise.all(phones.map((phone) => submit(phone)));
    expect(new Set(results.map((data) => data.me.id)).size).toBe(8);
    const reveals = results.filter((data) => data.game.phase === 'reveal');
    expect(reveals).toHaveLength(1);
    const { room, game } = reveals[0];
    expect(Object.values(game.round.answers)).toEqual(Array(8).fill(0));
    expect(Object.values(game.round.awards).sort((a, b) => a - b)).toEqual([
        30, 40, 50, 60, 70, 80, 90, 100,
    ]);
    for (const player of room.players) {
        expect(player.score).toBe(game.round.awards[player.id]);
    }
    await Promise.all([tv.reload(), phones[7].reload()]);
    for (const player of room.players) {
        await expect(seat(tv, player.name).locator('.player-score')).toHaveText(
            player.score + ' Points',
        );
    }
    await expect(phones[7].locator('.controller-name')).toHaveText('Max');
    await expect(phones[7].locator('.controller-score')).toHaveText(
        String(game.round.awards[results[7].me.id]),
    );
    await expect(phones[7].getByTestId('phone-points-gain')).toHaveCount(0);
});

test('A ninth controller waits for a vacant seat without taking over another identity', async ({
    party,
    browser,
}) => {
    const { tv, phones, code } = await party.open(8);
    const oldSeat = (await party.state()).room.players.find(
        (player) => player.name === 'Max',
    );
    const ninth = await browser.newContext({
        locale: 'en-US',
        viewport: { width: 390, height: 844 },
    });
    try {
        const guest = await ninth.newPage();
        await guest.goto(new URL('/join/' + code, tv.url()).href);
        await guest.locator('#player-name').fill('Jules');
        await button(guest, 'Enter the room').click();
        await expect(
            guest.getByText('This room is full: 8 players.', { exact: true }),
        ).toBeVisible();
        await leave(phones[7]);
        await expect(seat(tv, 'Max')).toHaveCount(0);
        await button(guest, 'Enter the room').click();
        await expect(seat(tv, 'Jules')).toHaveCount(1);
        await button(phones[7], 'Return to the room').click();
        await button(phones[7], 'Play').click();
        await expect(
            phones[7].getByText(
                'Your points are saved. Waiting for a free place.',
            ),
        ).toBeVisible();
        const occupied = (await party.state()).room;
        expect(occupied.occupied).toBe(8);
        expect(
            occupied.players.find((player) => player.name === 'Jules'),
        ).toMatchObject({ score: 0 });
        expect(occupied.players.map((player) => player.id)).not.toContain(
            oldSeat.id,
        );
        await leave(guest);
        await expect(seat(tv, 'Max')).toHaveCount(1);
        await expect(seat(tv, 'Jules')).toHaveCount(0);
        expect(
            (await party.state()).room.players.find(
                (player) => player.name === 'Max',
            ),
        ).toMatchObject({ id: oldSeat.id, status: 'connected' });
    } finally {
        await ninth.close();
    }
});

test('Temporary leadership follows arrival order and a deliberate transfer survives the former leader’s return', async ({
    party,
}) => {
    const {
        tv,
        phones: [camille, alex],
    } = await party.open(2);
    // Only the first guest should be eligible for the first relay.
    const morgan = await party.join('Morgan');
    const leader = (name) =>
        expect(seat(tv, name).locator('.player-name')).toContainText('♛');
    await leader('Camille');
    await leave(camille);
    await leader('Alex');
    await expect(alex.locator('[data-lobby-options]')).toBeVisible();
    await leave(alex);
    await leader('Morgan');
    await camille.reload();
    await leader('Camille');
    await expect(camille.locator('[data-lobby-options]')).toBeVisible();
    await alex.reload();
    await expect(seat(tv, 'Alex')).toHaveCount(1);
    await roomMenu(camille);
    await camille.locator('#new-chief').selectOption({ label: 'Morgan' });
    await button(camille, 'Pass the role').click();
    await leader('Morgan');
    await expect(camille.locator('#new-chief')).toHaveCount(0);
    await expect(morgan.locator('[data-lobby-options]')).toBeVisible();
    await camille.reload();
    await expect(camille.locator('.phone-status')).toContainText('Camille');
    await leader('Morgan');
    await expect(camille.locator('#game-rounds')).toHaveCount(0);
});

test('A late arrival and a returning player join the next round without changing the first scale', async ({
    party,
}) => {
    const {
        phones: [chief, second, third],
    } = await party.open(3);
    await party.start('quiz');
    await submit(chief);
    await leave(third);
    const late = await party.join('Robin');
    await third.reload();
    for (const phone of [late, third]) {
        await expect(
            phone.getByText('You will play the next question.'),
        ).toBeVisible();
        await expect(answer(phone)).toBeDisabled();
    }
    const { room, game } = await submit(second);
    expect(game.phase).toBe('reveal');
    expect(Object.values(game.round.answers)).toHaveLength(2);
    expect(
        Object.fromEntries(room.players.map((p) => [p.name, p.score])),
    ).toEqual({ Camille: 100, Alex: 65, Morgan: 0, Robin: 0 });
    // The short reveal expires naturally. Waiting for actual controls avoids skipping
    // question two when a slow browser has already advanced the server.
    await Promise.all(
        [late, third].map((phone) =>
            expect(answer(phone)).toBeEnabled({ timeout: 10000 }),
        ),
    );
    const resumed = await Promise.all(
        [late, third].map((phone) => submit(phone)),
    );
    for (const data of resumed) {
        expect(data.game.round.number).toBe(2);
        expect(data.game.me.answered).toBe(true);
    }
});

test('TV and phone reload during a pause keep the same question and confirmed answer', async ({
    party,
}) => {
    const {
        tv,
        phones: [chief, guest],
    } = await party.open(2);
    await party.start('quiz');
    const saved = await submit(guest);
    await chief.locator('.command-trigger').click();
    await button(chief, 'Pause game').click();
    await expect(tv.getByText('Game paused', { exact: true })).toBeVisible();
    await Promise.all([guest.reload(), tv.reload()]);
    await expect(guest.getByText('Game paused', { exact: true })).toBeVisible();
    await expect(tv.getByText('Game paused', { exact: true })).toBeVisible();
    const paused = await party.state();
    expect(paused.game.phase).toBe('paused');
    expect(paused.game.round.number).toBe(saved.game.round.number);
    expect(paused.game.round.answers).toEqual([]);
    await button(chief, 'Resume').click();
    await expect(answer(chief)).toBeEnabled({ timeout: 12000 });
    await expect(
        guest.locator('.game-choice.chosen[data-answer="0"]'),
    ).toBeVisible();
    await expect(answer(guest)).toBeDisabled();
    const result = await submit(chief, 1);
    expect(result.game.phase).toBe('reveal');
    expect(result.game.round.awards[saved.me.id]).toBe(100);
    expect(
        result.room.players.find((player) => player.id === saved.me.id).score,
    ).toBe(100);
});

test('Two tabs submit for one player, the late request cannot replace the accepted answer', async ({
    party,
}) => {
    const {
        phones: [chief, guest],
    } = await party.open(2);
    await party.start('quiz');
    const duplicate = await guest.context().newPage();
    try {
        await duplicate.goto(guest.url());
        await expect(answer(duplicate)).toBeEnabled();
        // Hold one real browser request in flight until the other tab has saved its choice.
        let receive;
        const held = new Promise((resolve) => {
            receive = resolve;
        });
        await duplicate.route('**/answer', (route) => receive(route), {
            times: 1,
        });
        const conflict = duplicate.waitForResponse((r) =>
            r.url().endsWith('/answer'),
        );
        await answer(duplicate, 1).click();
        const route = await held;
        const saved = await submit(guest);
        await route.continue();
        expect((await conflict).status()).toBe(409);
        await duplicate.reload();
        await expect(answer(duplicate)).toBeDisabled();
        await expect(
            duplicate.locator('.game-choice.chosen[data-answer="0"]'),
        ).toBeVisible();
        const result = await submit(chief, 1);
        expect(result.game.round.answers[saved.me.id]).toBe(0);
        expect(result.game.round.awards[saved.me.id]).toBe(100);
        expect(
            result.room.players.find((player) => player.id === saved.me.id)
                .score,
        ).toBe(100);
    } finally {
        await duplicate.close();
    }
});

test('Two live rooms with identical nicknames keep independent chat and games', async ({
    party,
}) => {
    const first = await party.open(2);
    const second = await party.open(2);
    expect(first.code).not.toBe(second.code);
    const message = 'Hello ' + first.code;
    const sender = first.phones[1];
    await sender.locator('.command-trigger').click();
    await sender.locator('.message-shortcut').click();
    await sender.locator('#chat-message').fill(message);
    await button(sender, 'Send message').click();
    await expect(first.tv.getByTestId('chat-bubble')).toHaveText(message);
    await party.sync();
    for (const page of [second.tv, ...second.phones]) {
        await expect(page.getByTestId('chat-bubble')).toHaveCount(0);
        await expect(page.getByText(message)).toHaveCount(0);
    }
    await party.start('quiz');
    await expect(answer(second.phones[0])).toBeEnabled();
    await expect(first.tv.getByTestId('screen-join')).toBeVisible();
    await expect(first.phones[0].locator('[data-lobby-options]')).toBeVisible();
    const snapshot = await first.tv.request.get(
        new URL('/rooms/' + first.code + '/state', first.tv.url()).href,
    );
    expect(snapshot.ok()).toBe(true);
    const data = await snapshot.json();
    expect(data.game).toBeNull();
    expect(
        data.room.players.every((p) => p.score === 0 && p.chat === null),
    ).toBe(true);
    const other = await party.state();
    expect(other.game.type).toBe('quiz');
    expect(other.room.players.map((p) => p.id)).not.toContain(
        data.room.players[0].id,
    );
});

test('A lost display pauses the game and reconnecting it restores the frozen round', async ({
    party,
}) => {
    const {
        tv,
        phones: [chief, guest],
    } = await party.open(2);
    await party.start('quiz');
    const saved = await submit(guest);
    const screenUrl = tv.url();
    // Navigate away from the screen but retain the same browser session.
    // Wait for the real server heartbeat grace period, not an arbitrary sleep.
    await tv.goto('about:blank');
    await expect(chief.getByText('Game paused', { exact: true })).toBeVisible({
        timeout: 24000,
    });
    await expect(guest.getByText('Game paused', { exact: true })).toBeVisible();
    expect((await party.state()).game.phase).toBe('paused');
    await tv.goto(screenUrl);
    await expect(chief.getByText('Resuming in…')).toBeVisible();
    await expect(answer(chief)).toBeEnabled({ timeout: 12000 });
    await expect(answer(guest)).toBeDisabled();
    await expect(tv.getByText('Quiz · Question 1 / 5')).toBeVisible();
    const result = await submit(chief, 1);
    expect(result.game.phase).toBe('reveal');
    expect(result.game.round.awards[saved.me.id]).toBe(100);
});
