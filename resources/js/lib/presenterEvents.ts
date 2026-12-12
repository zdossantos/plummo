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
        return cue(`${room.code}:return:${last}`, [10, 150]);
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

function partyEvents(previous: Snapshot, current: Snapshot, p: PartyState) {
    const prior = previous.room.party;
    const key = `${current.room.code}:party:${p.id}:${p.step}:${p.phase}`;
    const changed =
        prior?.id !== p.id || prior.step !== p.step || prior.phase !== p.phase;
    const now = current.serverTime;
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
    if (!changed) return [];
    if (p.phase === 'ready')
        return cue(
            key,
            prior?.phase === 'awards'
                ? [142, 143]
                : [21, 22, 23, 24, 25, 26, 27],
        );
    if (p.phase === 'break' && p.deadline !== null && now !== undefined)
        return cue(key, [28, 29, 30], (p.deadline - now) * 1000);
    if (p.phase === 'awards') {
        if (p.mode === 'coop')
            return cue(key, p.coopWon ? [134] : [131, 132, 133]);
        const table = partyStandings(
            current.room.players,
            p.finale ? p.race : p.scores,
        );
        return cue(key, [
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
        const line = { memory: 66, hide: 67, count: 68, cups: 69, author: 0 }[
            game.round.trial
        ];
        return line ? [line, 70] : [];
    }
    const lines = {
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
            ? cue(room.code + ':welcome', [1, 2, 3, 4, 5, 6, 7, 8, 9])
            : [];
    const before = previous.serverTime;
    if (
        previous.room.code !== room.code ||
        (before !== undefined && now !== undefined && now < before)
    )
        return [];
    if (room.party && room.party.phase !== 'playing')
        return partyEvents(previous, current, room.party);
    if (!game) return lobby(previous, room);
    const old = previous.game;
    const key = `${room.code}:game:${game.id}:${game.round.number}:`;
    const remaining = now === undefined ? 0 : (game.deadline - now) * 1000;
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
