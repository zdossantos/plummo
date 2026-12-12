import { presenterAllowed, type PresenterEvent } from './presenterEvents';
import type { Snapshot } from '@/types/rooms';

export type Stage = 'welcome' | 'friendly' | 'teasing' | 'final' | 'encore';
function blank(code = '') {
    return {
        code,
        game: 0,
        finished: false,
        games: 0,
        rounds: 0,
        round: 0,
        paused: 0,
        winner: 0,
        wins: 0,
        roster: '',
        leaders: [] as number[],
        first: 0,
        second: 0,
        last: 0,
        quiz: 0,
    };
}
function restore(raw?: string | null) {
    if (raw && raw.length < 2048) {
        try {
            const value = { second: 0, ...JSON.parse(raw) };
            const state = blank();
            if (
                Object.keys(state).every((k) => {
                    const field = value[k];
                    if (k === 'leaders')
                        return (
                            Array.isArray(field) &&
                            field.every(Number.isSafeInteger)
                        );
                    if (k === 'code' || k === 'roster')
                        return typeof field === 'string';
                    if (k === 'finished') return typeof field === 'boolean';
                    return Number.isSafeInteger(field);
                })
            )
                return Object.fromEntries(
                    Object.keys(state).map((k) => [k, value[k]]),
                ) as typeof state;
        } catch {
            /* Invalid session storage starts a new evening. */
        }
    }
    return blank();
}
function stage(s: ReturnType<typeof blank>, { room, game }: Snapshot): Stage {
    if (
        room.party?.phase === 'awards' ||
        room.party?.finale ||
        game?.phase === 'results' ||
        (game && game.round.number === game.round.total)
    )
        return 'final';
    if (s.games && (!game || game.round.number === 1)) return 'encore';
    return s.rounds >= 5 ? 'teasing' : s.rounds >= 2 ? 'friendly' : 'welcome';
}
function standings({ room, game }: Snapshot) {
    if (
        !game ||
        room.party?.mode === 'coop' ||
        ['chain', 'social'].includes(game.type)
    )
        return [];
    const ids = room.ranking
        .filter((p) => Object.hasOwn(game.scores, p.id))
        .map((p) => p.id);
    if (ids.length < 2 || ids.length !== Object.keys(game.scores).length)
        return [];
    return ids.sort((a, b) => game.scores[b] - game.scores[a]);
}
export class PresenterMemory {
    private state: ReturnType<typeof blank>;
    constructor(raw?: string | null) {
        this.state = restore(raw);
    }
    toJSON() {
        return this.state;
    }
    observe(
        previous: Snapshot | null,
        current: Snapshot,
    ): { stage: Stage; events: PresenterEvent[] } {
        const { game, room, serverTime } = current;
        const old = previous?.game;
        const silent = () => ({
            stage: stage(this.state, current),
            events: [],
        });
        if (
            current.me ||
            (previous?.serverTime !== undefined &&
                serverTime !== undefined &&
                serverTime < previous.serverTime)
        )
            return silent();
        if (this.state.code !== room.code) this.state = blank(room.code);
        const s = this.state;
        if (!game) return silent();
        if (game.id < s.game) return silent();
        if (game.id !== s.game) {
            if ((s.game && !s.finished) || (!previous && s.game))
                s.wins = s.winner = 0;
            Object.assign(s, {
                game: game.id,
                finished: false,
                round: 0,
                paused: 0,
                leaders: [],
                roster: '',
                first: 0,
                second: 0,
                last: 0,
                quiz: 0,
            });
        }
        const n = game.round.number;
        if (game.phase === 'paused' || game.phase === 'resuming') s.paused = n;
        const finished = game.phase === 'results';
        if (
            s.finished ||
            (!finished && (game.phase !== 'reveal' || n <= s.round))
        )
            return silent();
        const ids =
            'canceled' in game.round && game.round.canceled
                ? []
                : standings(current);
        const first =
            ids.length && game.scores[ids[0]] > game.scores[ids[1]]
                ? ids[0]
                : 0;
        let line = 0;
        if (finished) {
            s.finished = true;
            s.games++;
            const winner = game.targetReached || game.exhausted ? 0 : first;
            if (winner && s.wins && winner === s.winner)
                line = s.wins === 1 ? 441 : 445;
            else if (winner && s.wins >= 2) line = 449;
            s.wins = winner ? (winner === s.winner ? s.wins + 1 : 1) : 0;
            s.winner = winner;
        } else {
            s.rounds++;
            const roster = [...ids].sort().join(',');
            if (s.roster !== roster || s.round + 1 !== n) {
                s.leaders = [];
                s.first = s.second = s.last = s.quiz = 0;
            }
            s.roster = roster;
            s.round = n;
            const second =
                first &&
                (ids.length === 2 || game.scores[ids[1]] > game.scores[ids[2]])
                    ? ids[1]
                    : 0;
            if (first && first === s.last) line = 457;
            else if (
                first &&
                s.first &&
                s.first !== first &&
                s.leaders.includes(first)
            )
                line = 453;
            else if (
                first &&
                second &&
                first === s.second &&
                second === s.first &&
                game.scores[first] - game.scores[second] === 1
            )
                line = 115;
            s.second = second;
            if (first && !s.leaders.includes(first)) s.leaders.push(first);
            s.first = first;
            const last = ids[ids.length - 1];
            s.last =
                ids.length >= 3 &&
                game.scores[last] < game.scores[ids[ids.length - 2]]
                    ? last
                    : 0;
            const quiz = this.quiz(current, previous, ids);
            line ||= quiz.line;
            s.quiz = quiz.marker;
        }
        const windowMs = finished
            ? 8000
            : Math.floor(
                  (game.deadline - (serverTime ?? game.deadline)) * 1000,
              );
        if (
            !line ||
            windowMs <= 0 ||
            !previous ||
            !old ||
            old.id !== game.id ||
            old.round.number !== n ||
            old.phase === game.phase ||
            old.phase === 'results' ||
            previous.room.code !== room.code ||
            !presenterAllowed(previous) ||
            !presenterAllowed(current) ||
            (room.party && room.party.phase !== 'playing')
        )
            return silent();
        return {
            stage: stage(s, current),
            events: [
                {
                    key: `${room.code}:game:${game.id}:${n}:${game.phase}`,
                    ids:
                        line === 115
                            ? ['FR115']
                            : [0, 1, 2, 3].map((i) => 'FR' + (line + i)),
                    windowMs,
                },
            ],
        };
    }
    private quiz(
        { game, room, serverTime }: Snapshot,
        previous: Snapshot | null,
        ids: number[],
    ) {
        const none = { marker: 0, line: 0 };
        if (game?.type !== 'quiz' || !ids.length) return none;
        const old = previous?.game;
        const { answers, correct } = game.round;
        if (
            !answers ||
            correct === null ||
            Object.keys(answers).length !== ids.length ||
            !ids.every(
                (id) =>
                    Object.hasOwn(answers, id) &&
                    [room, previous?.room ?? room].every((r) =>
                        r.players.some(
                            (p) => p.id === id && p.status === 'connected',
                        ),
                    ),
            )
        )
            return none;
        const right = ids.filter((id) => answers[id] === correct);
        // Keep only the streak marker, never the choices or the question.
        const marker =
            right.length === ids.length
                ? -1
                : right.length === 1
                  ? right[0]
                  : 0;
        if (marker && this.state.quiz === marker)
            return { marker, line: marker === -1 ? 469 : 473 };
        if (!right.length && new Set(Object.values(answers)).size === 1)
            return { marker, line: 465 };
        if (
            old?.phase === 'answer' &&
            serverTime !== undefined &&
            this.state.paused !== game.round.number &&
            !old.settings.bonuses &&
            !old.bonuses?.enabled
        ) {
            const elapsed = serverTime - old.deadline + old.settings.duration;
            if (elapsed >= 0 && elapsed < 3) return { marker, line: 461 };
        }
        return { marker, line: 0 };
    }
}
