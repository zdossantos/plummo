import { ovation } from './roomEnergy';
import { partyStandings } from './party';
import type {
    BonusKind,
    GameState,
    PartyState,
    RoomState,
    Snapshot,
} from '@/types/rooms';

export type PresenterEvent = { key: string; ids: string[]; windowMs: number };

function cue(key: string, lines: number[], windowMs = 8000): PresenterEvent[] {
    if (!lines.length || !(windowMs > 0)) return [];
    return [
        {
            key,
            ids: lines.map((n) => 'FR' + String(n).padStart(3, '0')),
            windowMs: Math.floor(windowMs),
        },
    ];
}

function debateVote(game: GameState) {
    return (
        game.phase === 'voting' &&
        (game.type === 'tribunal' || game.type === 'impostor')
    );
}

// Screen snapshots only. No narration over music, spoken clues or debates.
export function presenterAllowed({ me, room, game }: Snapshot): boolean {
    if (me) return false;
    const duel = room.party?.duel;
    if (duel && (duel.stage === 'play' || duel.twist === 'silent'))
        return false;
    if (room.party && room.party.phase !== 'playing')
        return room.party.phase !== 'waiting';
    if (!game) return true;
    if (game.phase === 'results') return true;
    if (game.type === 'blind_test' || game.exhausted) return false;
    if (game.type === 'impostor' && game.phase === 'preparing') return false;
    if (debateVote(game)) return false;
    return ![
        'paused',
        'resuming',
        'waiting',
        'artist_missing',
        'speaking_first',
        'speaking_second',
        'presenting',
    ].includes(game.phase);
}

function lobby(previous: Snapshot, room: RoomState) {
    if (previous.game || previous.room.party) {
        const last = previous.room.party?.id ?? previous.game?.id;
        return cue(`${room.code}:return:${last}`, [
            10,
            150,
            ...(previous.room.party?.poll?.winner === 'stop' ? [770] : []),
        ]);
    }
    const before = previous.room.players;
    const here = room.players.filter((p) => p.status === 'connected');
    const arrivals = here.filter(
        (p) => !before.some((q) => q.id === p.id && q.status === 'connected'),
    );
    if (!arrivals.length) return [];
    if (arrivals.length > 1)
        return cue(
            `${room.code}:group:${arrivals
                .map((p) => p.id)
                .sort()
                .join('-')}`,
            [19],
        );
    const id = arrivals[0].id;
    if (previous.room.ranking.some((p) => p.id === id))
        return cue(`${room.code}:back:${id}`, [20]);
    const lines = [11, 12, 13, 14, 15];
    if (here.length <= 3) lines.push(15 + here.length);
    if (here.length === 3) lines.push(603);
    if (here.length === 8) lines.push(604);
    return cue(`${room.code}:join:${id}`, lines);
}

function podium(values: number[]) {
    const top = Math.max(...values);
    if (!(top > 0)) return [];
    if (values.filter((score) => score === top).length > 1) return [127, 128];
    return values.length >= 3
        ? [122, 123, 124, 125, 126, 129, 130]
        : [122, 123, 124, 125, 126];
}

const challenges: Record<string, number[]> = {
    statue: [676, 677, 678],
    orchestra: [679, 680, 681],
    smile: [682, 683, 684],
    toast: [685, 686, 687],
    twins: [688, 689, 690],
    penguins: [691, 692],
    slow: [693, 694],
    robot: [695, 696],
    oracle: [641, 642, 643, 644],
};
function programme(p: PartyState) {
    const formats = { apero: [605, 606], grande: [607, 608], nuit: [609, 610] };
    const moods = {
        chill: [611, 612],
        friends: [613, 614],
        chaos: [615, 616],
        family: [617, 618],
        competition: [619, 620],
        bonding: [621, 622],
    };
    return [
        ...(p.format ? formats[p.format] : []),
        ...(p.mood ? moods[p.mood] : []),
        ...(p.missions ? [626, 627, 628] : []),
    ];
}
function predictionResult(p: PartyState) {
    if (!p.outcome) return [];
    return [p.outcome.length === 0 ? 647 : p.outcome.length === 1 ? 645 : 646];
}
function ceremony(p: PartyState) {
    const best = Math.max(0, ...Object.values(p.oracle ?? {}));
    const oracles = Object.values(p.oracle ?? {}).filter((v) => v === best);
    const stars = Object.values(p.stars ?? {});
    const max = Math.max(0, ...stars);
    return [
        ...(p.tandem
            ? [697, 698]
            : max > 1 && stars.filter((v) => v === max).length === 1
              ? [699, 700]
              : []),
        ...(best ? (oracles.length === 1 ? [648, 649] : [650]) : []),
    ];
}
function verdict(p: PartyState, prior?: PartyState | null) {
    const current = p.reveals?.find((r) => !r.result) ?? p.reveals?.at(-1);
    if (!current) return [];
    const before =
        prior?.phase === 'awards'
            ? (prior.reveals?.find((r) => !r.result) ?? prior.reveals?.at(-1))
            : null;
    if (before?.player === current.player && before.result === current.result)
        return [];
    return current.result
        ? { won: [635, 636, 637], missed: [638, 639], undecided: [640] }[
              current.result
          ]
        : [632, 633, 634];
}

function partyEvents(previous: Snapshot, current: Snapshot, p: PartyState) {
    const prior = previous.room.party;
    const key = `${current.room.code}:party:${p.id}:${p.step}:${p.phase}`;
    const changed =
        prior?.id !== p.id || prior.step !== p.step || prior.phase !== p.phase;
    const now = current.serverTime;
    if (p.duel) {
        const d = p.duel;
        if (
            (!changed && prior?.duel?.stage === d.stage) ||
            now === undefined ||
            !p.deadline
        )
            return [];
        const window = (p.deadline - now) * 1000;
        if (d.stage === 'result')
            return cue(
                key + ':result',
                d.winners?.length
                    ? [
                          728,
                          735,
                          ...(d.winners.length > 1 &&
                          !['crowd', 'fusion'].includes(d.twist)
                              ? [730]
                              : []),
                          ...(p.mode !== 'duel' && d.twist !== 'gift'
                              ? [733]
                              : []),
                      ]
                    : [
                          728,
                          ...(['math', 'memory', 'odd'].includes(d.kind) &&
                          d.twist !== 'fusion'
                              ? [731]
                              : []),
                      ],
                window,
            );
        if (d.stage !== 'predict') return [];
        const twists: Record<string, number> = {
            fusion: 737,
            crowd: 738,
            double: 739,
            gift: 740,
            agent: 741,
            bank: 742,
            chaos: 743,
        };
        const kinds = {
            reflex: 722,
            math: 723,
            memory: 724,
            odd: 725,
            bluff: 726,
            focus: 727,
        };
        const lines = [kinds[d.kind]];
        if (twists[d.twist]) lines.push(twists[d.twist]);
        if (d.reason === 'close') lines.push(718);
        if (d.reason === 'cross') lines.push(716, 717);
        if (
            d.twist !== 'crowd' &&
            current.room.players.some(
                (player) =>
                    player.status === 'connected' &&
                    !d.pair.includes(player.id),
            )
        )
            lines.push(719, 720, 587, 643);
        return cue(key + ':predict', lines, window);
    }
    if (p.phase === 'awards' && p.poll && !changed && prior?.poll) {
        if (
            p.poll.winner &&
            p.poll.winner !== prior.poll.winner &&
            p.poll.winner !== 'stop'
        )
            return cue(key + ':majority', [765, 766]);
        if (p.poll.count > 0 && !prior.poll.count && !p.poll.winner)
            return cue(key + ':poll', [762, 763, 764]);
    }
    if (p.phase === 'wheel' && p.deadline !== null && now !== undefined) {
        // Express reserves two seconds after the wheel stops (PartyWheel.vue).
        const end = p.deadline - (p.mode === 'free' ? 0 : 2);
        if (changed && now < end && p.options.length > 1)
            return cue(
                key,
                [31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
                (end - now) * 1000,
            );
        const crossed =
            previous.serverTime !== undefined &&
            previous.serverTime < end &&
            now >= end;
        if ((changed && p.options.length === 1) || (!changed && crossed))
            return cue(
                key + ':stop',
                [41, 42, 43, 44],
                p.mode === 'free' ? 8000 : (p.deadline - now) * 1000,
            );
    }
    if (p.phase === 'awards') {
        const reaction = verdict(p, prior);
        if (reaction.length)
            return cue(
                key +
                    ':vote:' +
                    p.reveals.length +
                    ':' +
                    p.reveals.filter((r) => r.result).length,
                reaction,
            );
    }
    if (!changed) return [];
    if (p.phase === 'ready' && p.mode === 'duel') return [];
    if (p.phase === 'ready')
        return cue(
            key,
            prior?.phase === 'awards'
                ? [
                      142,
                      143,
                      ...(p.single
                          ? [769]
                          : p.format === 'apero'
                            ? [767]
                            : [768]),
                      ...(previous.room.players
                          .map((x) => x.id)
                          .sort()
                          .join() ===
                      current.room.players
                          .map((x) => x.id)
                          .sort()
                          .join()
                          ? [623, 624]
                          : []),
                  ]
                : [...programme(p), 21, 22, 23, 24, 25, 26, 27],
        );
    if (p.phase === 'break' && p.deadline !== null && now !== undefined) {
        const result = predictionResult(p);
        const pause = p.event
            ? challenges[p.event]
            : !p.interlude &&
                p.format &&
                p.program.length >= 6 &&
                p.step + 1 === p.program.length / 2
              ? [625]
              : [];
        const special = [...(pause ?? []), ...result];
        return [
            ...cue(key, special, (p.deadline - now) * 1000),
            ...cue(key + ':pause', [28, 29, 30], (p.deadline - now) * 1000),
        ];
    }
    if (p.phase === 'awards') {
        if (p.mode === 'coop')
            return cue(key, p.coopWon ? [134] : [131, 132, 133]);
        const table = partyStandings(
            current.room.players,
            p.finale ? p.race : p.scores,
        );
        return cue(key, [
            ...ceremony(p),
            ...(p.poll ? [756, 757, 758, 759, 762, 763] : []),
            ...predictionResult(p),
            ...podium(table.map((row) => row.value)),
            131,
            132,
            133,
            136,
            137,
            139,
            140,
            141,
        ]);
    }
    return [];
}

function intro(game: GameState) {
    if (game.type === 'mini_games' || game.type === 'confession') {
        const line = {
            memory: 66,
            hide: 67,
            count: 68,
            cups: 69,
            author: 0,
            connection: 0,
        }[game.round.trial];
        return line ? [line, 70] : [];
    }
    const lines = {
        connection: [],
        drawing: [47],
        social: [48, 49],
        quiz: [50, 51],
        blind_test: [],
        phrase: [54, 55],
        tribunal: [56, 57],
        bluff: [58, 59],
        affinity: [60, 61],
        impostor: [],
        chain: [64, 65],
    };
    return lines[game.type];
}

// Match the scoreboard in GamePlay, not the room's cumulative points.
function standings(old: GameState, game: GameState, room: RoomState) {
    if (
        room.party?.mode === 'coop' ||
        game.type === 'social' ||
        game.type === 'chain'
    )
        return [];
    const ids = room.ranking
        .filter((p) => Object.hasOwn(game.scores, p.id))
        .map((p) => p.id);
    if (
        ids.length < 2 ||
        ids.length !== Object.keys(old.scores).length ||
        ids.length !== Object.keys(game.scores).length ||
        !ids.every((id) => Object.hasOwn(old.scores, id))
    )
        return [];
    const leaders = (scores: GameState['scores']) => {
        const top = Math.max(...ids.map((id) => scores[id]));
        return ids.filter((id) => scores[id] === top);
    };
    const before = leaders(old.scores),
        after = leaders(game.scores);
    if (
        before.length === after.length &&
        after.every((id) => before.includes(id))
    )
        return [];
    if (after.length > 1) return after.length === 2 ? [112] : [119];
    if (before.length !== 1) return [];
    const first = after[0],
        others = ids.filter((id) => id !== first);
    const lines = [113, 114];
    const overtaken = others.filter(
        (id) => old.scores[id] > old.scores[first],
    ).length;
    if (overtaken === others.length) lines.push(111);
    if (overtaken === 3) lines.push(118);
    if (
        game.scores[first] -
            Math.max(...others.map((id) => game.scores[id])) ===
        1
    )
        lines.push(115);
    return lines;
}

function reveal(old: GameState, game: GameState, room: RoomState) {
    const r = game.round;
    if ('canceled' in r && r.canceled) return [];
    const changes = standings(old, game, room);
    if (changes.length) return changes;
    if (game.type === 'quiz' || game.type === 'mini_games') {
        const { answers, correct } = game.round;
        if (correct === null || !answers) return [];
        const correctCount = Object.values(answers).filter(
            (n) => n === correct,
        ).length;
        if (!Object.keys(answers).length) return [];
        if (!correctCount) return [85, 86];
        if (correctCount === 1 && Object.keys(answers).length > 1)
            return [81, 83];
        if (
            correctCount > 1 &&
            correctCount === Object.keys(answers).length &&
            room.players.length === correctCount &&
            room.players.every(
                (p) => p.status === 'connected' && answers[p.id] === correct,
            )
        )
            return [87, 88];
    }
    if (game.type === 'drawing' && game.round.word) {
        return Object.values(r.awards).some((n) => n > 0) ? [91] : [92];
    }
    if (game.type === 'impostor' && game.round.impostor !== null) {
        const { impostor, winners } = game.round;
        return winners.length === 1 && winners[0] === impostor ? [93] : [94];
    }
    if (game.type === 'social') {
        const { totals, candidates } = game.round;
        const eligible = candidates.filter((id) => id !== null).length;
        const votes = Object.values(totals).filter((n) => n > 0);
        if (eligible >= 3 && votes.length === 1 && votes[0] === eligible)
            return [82, 84];
        if (votes.length === 2) return [89, 90];
    }
    if (
        game.type === 'tribunal' &&
        game.round.counts.filter((n) => n > 0).length === 2
    )
        return [89, 90];
    if (game.type === 'chain' && game.round.entries.length > 1) return [95];
    return [];
}

const bonusLines: Partial<Record<BonusKind, number>> = {
    giant: 100,
    mirror: 101,
    clumsy: 102,
    curtain: 103,
    sneeze: 109,
};

function countdown(g: GameState) {
    if (g.phase === 'drawing') return [76];
    if (g.phase === 'writing') return [77, 78];
    if (g.phase === 'voting') return g.type === 'social' ? [79, 80] : [79];
    if (g.phase === 'answer' && g.type !== 'chain') return [71, 72, 73, 74, 75];
    return [];
}

// Return only the highest-priority transition. Never queue obsolete events.
export function presenterEvents(
    previous: Snapshot | null,
    current: Snapshot,
): PresenterEvent[] {
    if (!presenterAllowed(current)) return [];
    const { room, game, serverTime: now } = current;
    if (!previous)
        return !game && !room.party && !room.players.length
            ? cue(room.code + ':welcome', [1, 2, 3, 4, 5, 6, 7, 8, 9, 601, 602])
            : [];
    const before = previous.serverTime;
    if (
        previous.room.code !== room.code ||
        (before !== undefined && now !== undefined && now < before)
    )
        return [];
    if (!game && !room.party && !previous.game && !previous.room.party) {
        const wave = (snapshot: Snapshot) =>
            ovation(
                snapshot.room.players
                    .filter((p) => p.status === 'connected')
                    .map((p) => p.chat),
                snapshot.serverTime ?? 0,
            );
        const emoji = wave(current);
        const lines: Record<string, number[]> = {
            '👏': [539, 744, 745],
            '😂': [746, 747],
            '🔥': [748],
            '❤️': [749],
            '👀': [750],
        };
        if (emoji && lines[emoji] && wave(previous) !== emoji)
            return cue(room.code + ':wave:' + now, lines[emoji], 5000);
    }
    if (room.party && room.party.phase !== 'playing')
        return partyEvents(previous, current, room.party);
    if (
        !game &&
        room.gameSetup?.type === 'confession' &&
        previous.room.gameSetup?.type !== 'confession'
    )
        return cue(
            room.code + ':confession:setup:' + room.setupRevision,
            [651, 652, 653, 654, 655, 656],
        );
    if (!game) return lobby(previous, room);
    const old = previous.game;
    const key = `${room.code}:game:${game.id}:${game.round.number}:`;
    const remaining = now === undefined ? 0 : (game.deadline - now) * 1000;
    if (game.type === 'connection' && game.round.variant) {
        const r = game.round;
        if (
            game.phase === 'writing' &&
            (old?.id !== game.id || old.round.number !== r.number)
        ) {
            const lines = {
                telepathy: [701, 702],
                original: [703, 704],
                unanimous: [707, 708],
                duo: r.teams?.some((team) => team.length === 3)
                    ? [711]
                    : [705, 706],
            };
            return cue(
                key + 'rule',
                [...lines[game.round.variant], 248],
                remaining,
            );
        }
        if (
            game.phase === 'reveal' &&
            old?.id === game.id &&
            old.phase === 'writing'
        ) {
            const replies = Object.values(r.responses ?? {});
            if (
                replies.length > 1 &&
                replies.length === r.participants.length &&
                new Set(replies).size === 1
            )
                return cue(key + 'same', [712, 713, 715, 82], remaining);
        }
    }
    if (game.type === 'confession') {
        const r = game.round;
        if (old?.id !== game.id)
            return game.phase === 'writing'
                ? cue(
                      key + 'intro',
                      [
                          657,
                          658,
                          659,
                          ...(game.settings?.intimacy === 'bold'
                              ? [662, 663]
                              : [660, 661]),
                      ],
                      remaining,
                  )
                : [];
        if (!presenterAllowed(previous) || old.phase === game.phase) return [];
        if (game.phase === 'answer')
            return cue(
                key + 'guess',
                r.number === 1
                    ? [664, 665, 666]
                    : r.number === r.total
                      ? [669]
                      : [667, 668],
                remaining,
            );
        if (game.phase === 'reveal') {
            if (old.phase === 'writing')
                return cue(key + 'empty', [674], remaining);
            const votes = Object.values(r.answers ?? {});
            const right = votes.filter((v) => v === r.correct).length;
            return cue(
                key + 'vote',
                !votes.length
                    ? []
                    : !right
                      ? [670]
                      : votes.length < 2
                        ? []
                        : right === votes.length
                          ? [671]
                          : right === 1
                            ? [672]
                            : [673],
                remaining,
            );
        }
        if (
            game.phase === 'results' &&
            old.type === 'confession' &&
            old.round.text
        )
            return cue(key + 'results', [675]);
        return [];
    }
    if (
        room.party?.phase === 'playing' &&
        room.party.id === previous.room.party?.id &&
        room.party.reveals?.length === 1 &&
        !previous.room.party?.reveals?.length &&
        old?.id === game.id &&
        old.phase === game.phase &&
        game.phase !== 'results'
    )
        return cue(room.party.id + ':mission', [629, 630, 631], remaining);
    if (old?.id !== game.id) {
        if (
            game.round.number !== 1 ||
            ['results', 'reveal'].includes(game.phase)
        )
            return [];
        return cue(key + 'intro', intro(game), remaining);
    }
    if (
        !presenterAllowed(previous) &&
        !(debateVote(old) && game.phase === 'reveal')
    )
        return [];
    if (game.phase === 'results' && old.phase !== 'results') {
        if (game.targetReached) return cue(key + 'results', [134]);
        if (game.type === 'chain')
            return cue(key + 'results', [136, 137, 139, 140, 141]);
        const scores = room.ranking
            .filter((p) => Object.hasOwn(game.scores, p.id))
            .map((p) => game.scores[p.id]);
        return cue(key + 'results', [
            ...podium(scores),
            136,
            137,
            139,
            140,
            141,
        ]);
    }
    if (
        old.round.number !== game.round.number ||
        now === undefined ||
        remaining <= 0
    )
        return [];
    if (game.phase === 'reveal' && old.phase !== 'reveal')
        return cue(key + 'reveal', reveal(old, game, room), remaining);
    if (
        old.phase !== game.phase ||
        game.phase === 'reveal' ||
        game.phase === 'results'
    )
        return [];
    if (
        before !== undefined &&
        old.deadline - before > 5 &&
        remaining <= 5000 &&
        !game.bonuses?.clock
    )
        return cue(key + 'chrono', countdown(game), remaining);
    const effect = game.bonuses?.effects?.find(
        (e) =>
            now >= e.startedAt &&
            now - e.startedAt < 1.5 &&
            !old.bonuses?.effects?.some((o) => o.id === e.id),
    );
    if (effect) {
        const line = bonusLines[effect.kind];
        const windowMs =
            effect.expiresAt === null
                ? remaining
                : Math.min(remaining, (effect.expiresAt - now) * 1000);
        return cue(
            key + 'bonus:' + effect.id,
            line ? [line] : [96, 97, 98, 99],
            windowMs,
        );
    }
    return [];
}
