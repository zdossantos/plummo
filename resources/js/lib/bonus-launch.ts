import { BonusReceiptTracker } from './bonuses';
import { PlummoSnapshotBaseline } from './plummo-motion';
import type { BonusItem, GameState } from '@/types/rooms';

export type BonusLaunchEvent = BonusItem & {
    at: number;
    actorId: number;
    targetId?: number;
    reaction?: boolean;
    deflected?: boolean;
};

export class BonusLaunchTracker {
    private baseline = new PlummoSnapshotBaseline();
    private receipts = new BonusReceiptTracker<BonusLaunchEvent>();
    private inLobby = false;
    private context: number | undefined;

    observe(
        game: GameState | null,
        now: number,
        connected: boolean,
    ): BonusLaunchEvent[] {
        const state = this.baseline.observe(game, connected);
        if (state === 'waiting' || !game) {
            this.inLobby = connected && !game;
            return [];
        }
        // A connected lobby can receive the first launches with the game itself.
        const started = this.inLobby && this.context !== game.id;
        this.inLobby = false;
        const restored =
            !started && (state === 'baseline' || this.context !== game.id);
        this.context = game.id;
        const fresh = this.receipts.observe(
            game.id,
            game.bonuses?.launches ?? [],
            now,
            true,
        );
        return restored ? [] : fresh;
    }
}

export function selectImpactEvents(
    events: BonusLaunchEvent[],
): BonusLaunchEvent[] {
    if (events.length <= 2) return events;
    const attack = [...events].reverse().find((event) => !event.reaction);
    const latest = events[events.length - 1];
    return attack && attack !== latest ? [attack, latest] : events.slice(-2);
}
