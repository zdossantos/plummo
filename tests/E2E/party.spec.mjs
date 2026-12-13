import { test, expect } from './fixture.mjs';

async function clickAndRead(page, button, endpoint = 'party') {
    const [response] = await Promise.all([
        page.waitForResponse(
            (response) =>
                response.url().endsWith('/' + endpoint) &&
                response.request().method() === 'POST',
        ),
        button.click(),
    ]);
    expect(response.status(), endpoint).toBe(200);
    return response.json();
}

async function begin(party, size, mode) {
    const { tv, phones } = await party.open(size);
    const [chief, ...guests] = phones;
    await chief.locator('[data-lobby-options]').click();
    await chief.getByTestId('party-open').click();
    await chief
        .getByRole('button', {
            name: mode === 'coop' ? 'Team vs Plummo' : 'Express',
            exact: true,
        })
        .click();
    const proposal = await clickAndRead(
        chief,
        chief.getByTestId('party-prepare'),
    );
    const program =
        mode === 'coop'
            ? ['quiz', 'mini_games']
            : ['quiz', 'social', 'mini_games'];
    expect(proposal.room.party).toMatchObject({
        phase: 'ready',
        mode,
        program,
        ready: [],
        missions: true,
        finale: mode === 'express',
    });
    await party.sync();
    await expect(tv.locator('.program li')).toHaveCount(program.length);
    await expect(tv.locator('.checkin li')).toHaveCount(size);
    await expect(chief.getByTestId('party-start')).toBeDisabled();
    await Promise.all(
        guests.map(async (guest) => {
            await expect(guest.getByTestId('party-ready')).toBeVisible();
            await expect(guest.getByTestId('party-start')).toHaveCount(0);
            await clickAndRead(guest, guest.getByTestId('party-ready'));
        }),
    );
    await party.sync();
    await expect(tv.locator('.checkin li.confirmed')).toHaveCount(size);
    const launch = await clickAndRead(chief, chief.getByTestId('party-start'));
    expect(launch.room.party).toMatchObject({
        phase: 'playing',
        step: 0,
        id: proposal.room.party.id,
    });
    await party.sync();
    await expect(tv.getByText('Quiz · Question 1 / 5')).toBeVisible();
    return { tv, phones, chief, party, id: launch.room.party.id };
}

async function volunteerAndReveal({ tv, phones, party }) {
    const volunteer = phones[1];
    await volunteer.locator('.mission-trigger').click();
    const received = await clickAndRead(
        volunteer,
        volunteer.getByRole('button', { name: 'Give me a mission' }),
    );
    const secret = received.room.party.mission;
    expect(secret).toEqual(expect.any(String));
    expect(secret.length).toBeGreaterThan(0);
    await expect(volunteer.locator('.secret-card')).toContainText(secret);

    // Check the actual TV and peer payloads as well as what gets rendered.
    const observers = [tv, ...phones.filter((page) => page !== volunteer)];
    const pending = observers.map((page) =>
        page.waitForResponse(
            (r) =>
                r.ok() &&
                r
                    .url()
                    .endsWith(page === tv ? '/screen-presence' : '/presence'),
        ),
    );
    await party.sync();
    const responses = await Promise.all(pending);
    for (const [index, response] of responses.entries()) {
        const payload = await response.json();
        expect(payload.room.party).toMatchObject({
            mission: null,
            reveals: [],
        });
        expect(payload.room.party).not.toHaveProperty('private');
        expect(JSON.stringify(payload)).not.toContain(secret);
        await expect(
            observers[index].getByText(secret, { exact: false }),
        ).toHaveCount(0);
    }
    await volunteer.reload();
    await volunteer.locator('.mission-trigger').click();
    await expect(volunteer.locator('.secret-card')).toContainText(secret);
    const shared = await clickAndRead(
        volunteer,
        volunteer.getByRole('button', { name: 'Reveal to everyone' }),
    );
    expect(shared.room.party.reveals).toEqual([
        { player: received.me.id, text: secret },
    ]);
    expect(shared.room.party.scores).toEqual(received.room.party.scores);
    await party.sync();
    await expect(tv.locator('.progress-label')).toContainText(
        'Alex · ' + secret,
    );
    return secret;
}

// Each phone actually plays each round. Only the passive stages (observation,
// reveal and intermission) have their deadlines shortened by the fixture.
async function playGame({ party, tv, phones }, type, trial) {
    let state = await party.state();
    const id = state.game.id;
    let successes = 0;
    for (let number = 1; number <= 5; number++) {
        if (state.game.phase === 'observing') state = await party.advance();
        expect(state.game).toMatchObject({
            id,
            type,
            phase: type === 'social' ? 'voting' : 'answer',
            round: { number, total: 5 },
        });
        if (trial) expect(state.game.round.trial).toBe(trial);
        await party.sync();
        if (type !== 'quiz')
            await expect(
                tv.getByTestId(type === 'social' ? 'social-play' : 'mini-play'),
            ).toBeVisible();
        const tvAnswer =
            type !== 'quiz'
                ? null
                : await tv
                      .locator('.game-choice')
                      .filter({
                          has: tv.locator('.text-summary', { hasText: /^A$/ }),
                      })
                      .getAttribute('data-answer');
        const results = await Promise.all(
            phones.map(async (phone, i) => {
                const button =
                    type === 'social'
                        ? phone.locator('.social-card').first()
                        : type === 'quiz'
                          ? phone.locator(
                                '[data-answer="' + tvAnswer + '"] .choice-face',
                            )
                          : phone.locator(
                                '[data-mini-choice="' +
                                    (i % state.game.round.choices.length) +
                                    '"]',
                            );
                const result = await clickAndRead(phone, button, 'answer');
                expect(result.game.id).toBe(id);
                expect(result.game.round.number).toBe(number);
                return result.game;
            }),
        );
        const reveal = results.find((game) => game.phase === 'reveal');
        expect(reveal, type + ' round ' + number).toBeDefined();
        if (type === 'social') {
            expect(Object.values(reveal.round.totals)).toContain(phones.length);
            expect(reveal.round).not.toHaveProperty('votes');
        } else {
            const wins = Object.keys(reveal.round.awards).length;
            if (type === 'quiz') expect(wins).toBe(phones.length);
            successes += wins;
        }
        state = await party.advance();
    }
    expect(state.game.phase).toBe('results');
    await party.sync();
    return { state, successes };
}

for (const size of [3, 4, 5, 6, 7, 8]) {
    test(
        'Express with ' +
            size +
            ' players, wheel, final race and fresh rematch consent',
        async ({ party }) => {
            const group = await begin(party, size, 'express');
            const { tv, chief, phones, id } = group;
            const mission = size === 3 ? await volunteerAndReveal(group) : null;
            const quiz = await playGame(group, 'quiz');
            expect(quiz.state.room.party).toMatchObject({
                phase: 'break',
                step: 0,
            });
            await expect(tv.locator('[data-phase="break"]')).toBeVisible();
            await expect(tv.getByTestId('interlude')).toBeVisible();
            await expect(chief.getByTestId('interlude')).toBeVisible();
            await party.advance();
            const social = await playGame(group, 'social');
            expect(social.state.room.party).toMatchObject({
                phase: 'break',
                step: 1,
            });
            const draw = (await party.advance()).room.party;
            expect(draw.phase).toBe('wheel');
            expect(new Set(draw.options).size).toBe(2);
            expect(draw.options).toContain(draw.choice);
            await party.sync();
            await expect(tv.locator('.drawing-wheel')).toBeVisible();
            await expect(chief.locator('.drawing-wheel')).toBeVisible();
            const finale = (await party.advance()).room.party;
            expect(finale).toMatchObject({
                phase: 'playing',
                step: 2,
                choice: draw.choice,
            });
            const race = await playGame(group, 'mini_games', draw.choice);
            const { room } = race.state;
            expect(room.party).toMatchObject({
                phase: 'awards',
                id,
                finale: true,
            });
            const sum = (scores) =>
                Object.values(scores).reduce((a, b) => a + b, 0);
            expect(sum(room.party.race)).toBe(
                sum(finale.race) + 2 * race.successes,
            );
            for (const player of room.players)
                expect(room.party.scores[player.id]).toBe(player.score);
            await expect(tv.locator('.standings li')).toHaveCount(size);
            await expect(tv.locator('.standings .first').first()).toContainText(
                Math.max(...Object.values(room.party.race)) + ' steps',
            );
            if (mission) {
                const ceremony = tv.getByTestId('mission-ceremony');
                await expect(ceremony).toContainText(mission);
                await expect(phones[1].locator('[data-vote]')).toHaveCount(0);
                const ballot = await clickAndRead(
                    chief,
                    chief.locator('[data-vote="yes"]'),
                );
                expect(ballot.room.party.reveals[0].result).toBeNull();
                expect(ballot.room.party).not.toHaveProperty('ballots');
                await chief.reload();
                await expect(
                    chief.getByTestId('mission-ceremony'),
                ).toBeVisible();
                await expect(chief.locator('[data-vote]')).toHaveCount(0);
                await clickAndRead(
                    phones[2],
                    phones[2].locator('[data-vote="pass"]'),
                );
                await party.sync();
                await expect(ceremony).toContainText('Mission accomplished!');
                await chief.locator('.party-show summary').click();
                await expect(
                    chief.locator('.party-show details'),
                ).toContainText(mission);
            }
            if (size === 3) {
                const guest = phones[2];
                await guest.locator('.command-trigger').click();
                await guest.locator('.memory-control').click();
                const album = guest.locator('.memory-drawer');
                await expect(
                    album.getByText('Tonight’s highlights'),
                ).toBeVisible();
                const [file] = await Promise.all([
                    guest.waitForEvent('download'),
                    album
                        .getByRole('button', { name: 'Save group photo' })
                        .click(),
                ]);
                expect(file.suggestedFilename()).toBe('Plummo.png');
                expect(await file.failure()).toBeNull();
                await guest.keyboard.press('Escape');
            }
            const rematch = await clickAndRead(
                chief,
                chief.getByTestId('party-rematch'),
            );
            expect(rematch.room.party.id).not.toBe(id);
            expect(rematch.room.party.encore).toBe(true);
            expect(rematch.room.party).toMatchObject({
                phase: 'ready',
                ready: [],
                reveals: [],
                mission: null,
            });
            expect(rematch.room.players.map((p) => [p.id, p.score])).toEqual(
                room.players.map((p) => [p.id, p.score]),
            );
            await party.sync();
            await expect(chief.getByTestId('party-start')).toBeDisabled();
            await expect(phones[1].getByTestId('party-ready')).toBeEnabled();
            await expect(tv.locator('.checkin li.confirmed')).toHaveCount(1);
        },
    );
}

test('two players share one cooperative meter across the quiz and mini-games', async ({
    party,
}) => {
    const group = await begin(party, 2, 'coop');
    const { tv, chief } = group;
    const quiz = await playGame(group, 'quiz');
    expect(quiz.state.room.party).toMatchObject({
        phase: 'break',
        wins: 10,
        attempts: 10,
    });
    await expect(tv.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    await party.advance();
    const mini = await playGame(group, 'mini_games');
    const wins = quiz.successes + mini.successes;
    expect(mini.state.room.party).toMatchObject({
        phase: 'awards',
        wins,
        attempts: 20,
        coopWon: wins >= 12,
    });
    await expect(tv.getByRole('meter')).toHaveAttribute(
        'aria-valuenow',
        String(wins * 5),
    );
    await expect(tv.locator('.party-show h1')).toHaveText(
        wins >= 12 ? 'You beat Plummo!' : 'Plummo wins the challenge!',
    );
    const guest = group.phones[1];
    await expect(tv.getByTestId('personal-card')).toHaveCount(0);
    await guest.getByTestId('personal-card').click();
    await expect(guest.getByTestId('card-preview')).toContainText('Alex');
    const [download] = await Promise.all([
        guest.waitForEvent('download'),
        guest.getByTestId('save-card').click(),
    ]);
    expect(download.suggestedFilename()).toBe('Plummo-story.png');
    expect(await download.failure()).toBeNull();
    const vote = await clickAndRead(
        guest,
        guest.locator('[data-encore="last"]'),
    );
    expect(vote.room.party.poll.choice).toBe('last');
    expect(vote.room.party).not.toHaveProperty('encoreVotes');
    await guest.reload();
    await expect(guest.locator('[data-encore="last"]')).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await party.sync();
    await expect(tv.locator('[data-total="last"]')).toContainText('1');
    await expect(chief.getByTestId('encore-confirm')).toHaveCount(0);
    await clickAndRead(chief, chief.locator('[data-encore="last"]'));
    const next = await clickAndRead(chief, chief.getByTestId('encore-confirm'));
    expect(next.room.party).toMatchObject({
        phase: 'ready',
        ready: [],
        program: ['mini_games'],
        single: true,
    });
    await expect(chief.getByTestId('party-start')).toBeDisabled();
    await clickAndRead(chief, chief.getByTestId('party-cancel'));
    await chief.locator('[data-lobby-options]').click();
    await expect(chief.getByTestId('party-open')).toBeVisible();
    expect((await party.state()).room.party).toBeNull();
});
