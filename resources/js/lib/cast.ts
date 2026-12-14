import type { GameState, RoomState, Player } from '@/types/rooms';
import { BonusLaunchTracker } from './bonus-launch';
import { ready } from './theatre';

export const gestures = {
    '😂': 'laugh',
    '😏': 'tease',
    '❤️': 'love',
    '👏': 'clap',
    '😱': 'shock',
    '😭': 'cry',
    '💃': 'dance',
    '🤝': 'five',
    '🥳': 'party',
    '🚀': 'jump',
} as const;
export function gestureFor(dy: number, ms: number) {
    return dy <= -30 ? '🚀' : ms >= 500 ? '🥳' : null;
}
export function parseGesture(
    message: string,
    players: Player[],
    actor: number,
) {
    const [icon, ...rest] = message.split(' → ');
    if (!Object.hasOwn(gestures, icon)) return null;
    const kind = gestures[icon as keyof typeof gestures];
    if (!rest.length) return { kind, actor, target: undefined };
    const matches = players.filter(
        (p) => p.status === 'connected' && p.name === rest.join(' → '),
    );
    return matches.length === 1 && matches[0].id !== actor
        ? { kind, actor, target: matches[0].id }
        : null;
}
export function socialTime(game: GameState | null) {
    return !game || ['reveal', 'results'].includes(game.phase);
}
export type Scene = { actor: number; target?: number; kind: string };
type MoodMemory = {
    wins: number;
    losses: number;
    attacker?: number;
    hits: number;
    cooling?: boolean;
};
function snapshot(room: RoomState, game: GameState | null) {
    const online = room.players.filter((p) => p.status === 'connected');
    return {
        code: room.code,
        online: online.map((p) => p.id),
        ready: online.filter((p) => ready(room, p)).map((p) => p.id),
        chats: new Map(online.map((p) => [p.id, p.chat?.expiresAt])),
        leader: leaderOf(room),
        game: game?.id,
        round: game?.round.number,
        chain: game?.type === 'chain' ? game.round.index : undefined,
        phase: game?.phase,
        duel: room.party?.duel?.stage,
        party: room.party?.phase,
    };
}
export function leaderOf(room: RoomState) {
    if (room.party?.mode === 'coop') return;
    const [first, second] = room.ranking;
    if (first?.score > 0 && first.score > (second?.score ?? 0)) return first.id;
}
export class CastDirector {
    private previous?: ReturnType<typeof snapshot>;
    private stale?: RoomState;
    private moods = new Map<number, MoodMemory>();
    private friends = new Map<string, number>();
    private bonuses = new BonusLaunchTracker();
    private memory(id: number) {
        const entry = this.moods.get(id) ?? { wins: 0, losses: 0, hits: 0 };
        this.moods.set(id, entry);
        return entry;
    }
    feeling(id: number) {
        const m = this.moods.get(id);
        if (!m) return;
        if (m.hits >= 2) return 'smirk';
        if (m.losses >= 2) return 'focus';
        if (m.wins >= 2) return 'proud';
    }
    rival(id: number) {
        const m = this.moods.get(id);
        return m && m.hits >= 2 ? m.attacker : undefined;
    }
    observe(
        room: RoomState,
        game: GameState | null,
        now: number,
        connected: boolean,
    ): Scene | null {
        const launches = this.bonuses.observe(game, now, connected);
        if (!connected) {
            this.stale = room;
            this.previous = undefined;
            return null;
        }
        if (room === this.stale) return null;
        this.stale = undefined;
        const old = this.previous,
            next = snapshot(room, game);
        this.previous = next;
        if (!old || old.code !== room.code) {
            this.moods.clear();
            this.friends.clear();
            return null;
        }
        const ids = next.online;
        const present = new Set(
            room.players.filter((p) => p.status !== 'left').map((p) => p.id),
        );
        for (const id of this.moods.keys())
            if (!present.has(id)) this.moods.delete(id);
        for (const key of this.friends.keys())
            if (key.split(',').some((id) => !present.has(Number(id))))
                this.friends.delete(key);
        if (
            !ids.length ||
            game?.phase === 'paused' ||
            game?.phase === 'resuming'
        )
            return null;
        let impact: Scene | null = null;
        // A shield/boomerang names its owner. Only pair it with the preceding
        // launch in this fresh batch, never with an earlier snapshot.
        let sender: number | undefined;
        for (const event of launches) {
            const actor = event.actorId;
            if (event.reaction) {
                if (
                    sender &&
                    actor !== sender &&
                    ids.includes(actor) &&
                    ['shield', 'boomerang', 'reflect', 'shell'].includes(
                        event.kind,
                    )
                )
                    impact = { kind: 'block', actor: sender, target: actor };
                continue;
            }
            sender = ids.includes(actor) ? actor : undefined;
            if (!sender) continue;
            const target = event.targetId;
            if (target && target !== actor && ids.includes(target)) {
                impact = { kind: 'attack', actor, target };
            } else if (
                [
                    'bomb',
                    'poison',
                    'stamp',
                    'paint',
                    'giant',
                    'clumsy',
                ].includes(event.kind)
            ) {
                impact = { kind: 'attack', actor };
            }
        }
        if (impact?.kind === 'attack' && impact.target) {
            const m = this.memory(impact.target);
            m.hits = m.attacker === impact.actor ? m.hits + 1 : 1;
            m.attacker = impact.actor;
            m.cooling = false;
        }
        const pair = room.party?.duel?.pair;
        if (pair && next.duel === 'predict' && old.duel !== next.duel)
            return { kind: 'duel', actor: pair[0], target: pair[1] };
        if (
            (game?.phase === 'results' && old.phase !== 'results') ||
            (next.party === 'awards' && old.party !== 'awards')
        )
            return { kind: 'finale', actor: next.leader ?? ids[0] };
        if (
            game?.phase === 'reveal' &&
            (old.phase !== 'reveal' ||
                old.round !== next.round ||
                old.chain !== next.chain ||
                old.game !== next.game) &&
            old.phase !== 'resuming' &&
            old.phase !== 'paused'
        ) {
            const awards = game.round.awards;
            const winners = ids.filter((id) => awards[id] > 0);
            const comeback = winners.find((id) => this.memory(id).losses >= 2);
            for (const id of ids) {
                const m = this.memory(id);
                if (m.cooling) m.hits = 0;
                m.cooling = true;
                // Rapid scoring only pays correct answers. Count a public miss, never an absent spectator.
                if (
                    awards[id] === undefined &&
                    !(
                        'answers' in game.round &&
                        game.round.answers &&
                        Object.hasOwn(game.round.answers, id)
                    )
                )
                    continue;
                m.wins = awards[id] > 0 ? m.wins + 1 : 0;
                m.losses = awards[id] > 0 ? 0 : m.losses + 1;
            }
            const [actor, target] = winners;
            let bond = 0;
            for (const a of winners)
                for (const b of winners)
                    if (a < b) {
                        const key = a + ',' + b;
                        const count = (this.friends.get(key) ?? 0) + 1;
                        this.friends.set(key, count);
                        if ([a, b].includes(actor) && [a, b].includes(target))
                            bond = count;
                    }
            if (game.type === 'connection') {
                const round = game.round;
                for (const group of round.links ?? []) {
                    const matched = group.filter((id) => ids.includes(id));
                    if (matched.length >= 2)
                        return {
                            kind: 'link',
                            actor: matched[0],
                            target: matched[1],
                        };
                }
            }
            if (game.type === 'chain') {
                const creators = game.round.entries
                    .map((e) => e.player)
                    .filter((id) => ids.includes(id));
                return creators.length > 1
                    ? { kind: 'pass', actor: creators[0], target: creators[1] }
                    : null;
            }
            if (comeback)
                return {
                    kind: 'comeback',
                    actor: comeback,
                    target: old.leader,
                };
            if (next.leader && old.leader && next.leader !== old.leader)
                return {
                    kind: 'overtake',
                    actor: next.leader,
                    target: old.leader,
                };
            if (target)
                return { kind: bond > 1 ? 'buddies' : 'five', actor, target };
            if (actor)
                return {
                    kind: this.memory(actor).wins >= 2 ? 'streak' : 'cheer',
                    actor,
                };
            if (
                game.type === 'quiz' ||
                game.type === 'blind_test' ||
                Object.keys(awards).length
            )
                return { kind: 'confused', actor: ids[0], target: ids[1] };
        }
        if (impact) return impact;
        if (game && old.game !== game.id)
            return { kind: 'start', actor: ids[0] };
        if (!socialTime(game) || next.duel === 'play') return null;
        const newcomer = ids.find((id) => !old.online.includes(id));
        if (newcomer) return { kind: 'welcome', actor: newcomer };
        const hand = next.ready.find((id) => !old.ready.includes(id));
        if (hand) return { kind: 'ready', actor: hand };
        if (room.chatEnabled)
            for (const p of room.players) {
                if (
                    !ids.includes(p.id) ||
                    !p.chat ||
                    p.chat.expiresAt <= now ||
                    old.chats.get(p.id) === p.chat.expiresAt
                )
                    continue;
                const gesture = parseGesture(
                    p.chat.message,
                    room.players,
                    p.id,
                );
                if (gesture) return gesture;
            }
        return null;
    }
}
