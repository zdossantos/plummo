import type { GameState, PartyState } from '@/types/rooms';

type Snapshot = { party?: PartyState | null; game?: GameState | null };
export function studioCue(
    party: PartyState | null | undefined,
    game: GameState | null,
    previous?: Snapshot,
) {
    if (!previous) return null;
    if (party?.phase === 'ready' && previous.party?.id !== party.id)
        return 'opening';
    if (party?.phase === 'awards' && previous.party?.phase !== 'awards')
        return 'podium';
    if (!game || ['paused', 'resuming'].includes(game.phase)) return null;
    if (game.id !== previous.game?.id)
        return game.round.number === 1 &&
            !['reveal', 'results'].includes(game.phase)
            ? 'game'
            : null;
    if (game.phase === 'results' && previous.game.phase !== 'results')
        return 'podium';
    if (
        game.phase === 'reveal' &&
        previous.game.phase !== 'reveal' &&
        previous.game.phase !== 'resuming'
    )
        return 'reveal';
    return null;
}
export type StudioCue = NonNullable<ReturnType<typeof studioCue>>;

export function suspenseBeat(game: GameState | null, now: number) {
    if (
        !game ||
        game.type === 'blind_test' ||
        game.bonuses?.clock?.frozenValue != null ||
        game.bonuses?.effects?.some((e) => e.kind === 'watch') ||
        !['answer', 'voting', 'writing', 'drawing'].includes(game.phase)
    )
        return 0;
    const remaining = Math.ceil(game.deadline - now);
    return remaining > 0 && remaining <= 8 ? remaining : 0;
}
export function podiumDelay(rank: number) {
    return Math.max(0, 3 - rank) * 320;
}
