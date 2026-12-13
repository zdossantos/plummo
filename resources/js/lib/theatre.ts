import type { GameState, RoomState, Player } from '@/types/rooms';
import { reaction } from './presenterAct';
import { studioCue } from './studio';

type Stage = { room: RoomState; game: GameState | null };

export function ready(room: RoomState, p: Player) {
    if (p.status !== 'connected' || p.id === room.chiefId) return false;
    return room.party
        ? room.party.phase === 'ready' && room.party.ready.includes(p.id)
        : !!room.gameSetup && !!p.ready;
}
function allReady(room: RoomState) {
    const guests = room.players.filter(
        (p) => p.status === 'connected' && p.id !== room.chiefId,
    );
    return guests.length > 0 && guests.every((p) => ready(room, p));
}
export function mode({ room, game }: Stage) {
    if (room.party?.phase === 'awards' || game?.phase === 'results')
        return 'podium';
    if (room.party && room.party.phase !== 'playing') return 'quiet';
    if (game) return game.type === 'quiz' ? 'quiz' : 'quiet';
    return room.memories?.recap || room.memories?.awards?.length
        ? 'encore'
        : 'forest';
}
export function cue(old: Stage | undefined, next: Stage) {
    const { game, room } = next;
    if (
        !old ||
        old.room.code !== room.code ||
        [game, old.game].some(
            (g) => g && ['paused', 'resuming'].includes(g.phase),
        )
    )
        return null;
    const studio = studioCue(room.party, game, {
        party: old.room.party,
        game: old.game,
    });
    if (studio === 'podium') return studio;
    if (!game && !old.game && room.party?.id === old.room.party?.id) {
        if (!room.party) {
            if (reaction(old, next, 1)?.act === 'peek') return 'enter';
            if (
                old.room.players.some(
                    (p) =>
                        p.status !== 'left' &&
                        !room.players.some(
                            (n) => n.id === p.id && n.status !== 'left',
                        ),
                )
            )
                return 'leave';
        }
        if (
            room.setupRevision === old.room.setupRevision &&
            old.room.chiefId === room.chiefId &&
            room.party?.phase === old.room.party?.phase &&
            allReady(room) &&
            !allReady(old.room) &&
            room.players.some(
                (p) =>
                    ready(room, p) &&
                    old.room.players.some(
                        (o) =>
                            o.id === p.id &&
                            o.status === 'connected' &&
                            !ready(old.room, o),
                    ),
            )
        )
            return 'ready';
    }
    if (
        game?.type !== 'quiz' ||
        game.phase !== 'reveal' ||
        typeof game.round.correct !== 'number'
    )
        return null;
    const participants = (r: RoomState) =>
        r.players.filter(
            (p) => p.status === 'connected' || p.status === 'disconnected',
        );
    const players = participants(room);
    const previous = participants(old.room);
    if (
        players.length !== previous.length ||
        players.some((p) => !previous.some((o) => o.id === p.id))
    )
        return null;
    const act = reaction(old, next, 1);
    if (act?.act === 'cover') return 'miss';
    if (
        act?.act === 'cheer' &&
        players.length &&
        players.every(
            (p) => game.round.answers?.[p.id] === game.round.correct,
        ) &&
        Object.keys(game.round.answers ?? {}).length === players.length
    )
        return 'perfect';
    return null;
}
export type Cue = ReturnType<typeof cue>;
export type Mode = ReturnType<typeof mode>;

// A negative index leaves both sides neutral, including ties and hidden votes.
export function stageFocus(game: GameState | null) {
    if (game?.type === 'quiz' || game?.type === 'blind_test')
        return game.phase === 'reveal' ? (game.round.correct ?? -1) : -1;
    if (game?.type !== 'tribunal' || game.round.canceled) return -1;
    if (game.phase === 'reveal') {
        const [a = 0, b = 0] = game.round.counts;
        return a === b ? -1 : a > b ? 0 : 1;
    }
    if (
        (game.phase === 'speaking_first' || game.phase === 'speaking_second') &&
        game.round.speakerId !== null
    )
        return game.round.advocates.indexOf(game.round.speakerId);
    return -1;
}
