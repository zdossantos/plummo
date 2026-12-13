import type { GameState, RoomState } from '@/types/rooms';
import type { BonusLaunchEvent } from './bonus-launch';

export type Act = {
    act: 'pull' | 'peek' | 'cover' | 'cheer' | 'popcorn' | 'nap' | 'bandage';
    player?: number;
};
type Stage = { room: RoomState; game: GameState | null };
export function direction(origin: number, target: number) {
    return Math.abs(origin - target) < 24
        ? 'center'
        : target < origin
          ? 'left'
          : 'right';
}

export function reaction(
    previous: Stage | undefined,
    { room, game }: Stage,
    roll = Math.random(),
): Act | null {
    if (!previous || previous.room.code !== room.code) return null;
    if (!game && !previous.game && !room.party) {
        const newcomer = room.players.find(
            (p) =>
                p.status === 'connected' &&
                !previous.room.players.some((old) => old.id === p.id),
        );
        return newcomer ? { act: 'peek', player: newcomer.id } : null;
    }
    const old = previous.game;
    if (
        !game ||
        !old ||
        game.id !== old.id ||
        game.round.number !== old.round.number ||
        old.phase === game.phase ||
        ['paused', 'resuming'].includes(old.phase)
    )
        return null;
    if (
        (game.type === 'tribunal' || game.type === 'impostor') &&
        game.phase === 'voting' &&
        roll < 0.2
    )
        return { act: 'popcorn' };
    if (
        game.type !== 'quiz' ||
        game.phase !== 'reveal' ||
        old.phase !== 'answer'
    )
        return null;
    const { answers, correct } = game.round;
    if (!answers || correct === null || !Object.keys(answers).length)
        return null;
    const hits = Object.keys(answers).filter(
        (id) => answers[Number(id)] === correct,
    );
    if (!hits.length) return { act: 'cover' };
    if (hits.length === 1) return { act: 'cheer', player: Number(hits[0]) };
    return hits.length === Object.keys(answers).length
        ? { act: 'cheer' }
        : null;
}
export function afterImpact(
    events: BonusLaunchEvent[],
    roll = Math.random(),
): Act | null {
    const hit = events.find(
        (event) =>
            ['bolt', 'strike', 'pinata'].includes(event.kind) &&
            !event.deflected &&
            !event.reaction,
    );
    return hit && roll < 0.15 ? { act: 'bandage', player: hit.actorId } : null;
}
