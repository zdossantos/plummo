import type { Personality } from '@/types/memories';
import type { GameState, Player } from '@/types/rooms';
import type { PlummoMotion } from './plummo-motion';

export type Mood = 'neutral' | 'focus' | 'rest' | 'win' | 'miss' | 'surprise';

// Only public phases and revealed awards may change a player's face on TV.
export function moodFor(
    game: GameState | null,
    id: number,
    status: Player['status'],
): Mood {
    if (status !== 'connected' || game?.phase === 'paused') return 'rest';
    if (!game || game.phase === 'waiting' || game.phase === 'results')
        return 'neutral';
    if (game.phase === 'reveal') {
        const awards = game.round.awards;
        if (awards[id] > 0) return 'win';
        return Object.values(awards).some((points) => points > 0)
            ? 'miss'
            : 'neutral';
    }
    if (game.phase === 'resuming' || game.phase === 'presenting')
        return 'surprise';
    return 'focus';
}

const traits = {
    classic: {
        miss: 'oops',
        idle: 'smile',
        victory: 'laugh',
        gestures: ['wiggle', 'stretch', 'hello', 'boing'],
    },
    shy: {
        miss: 'bashful',
        idle: 'blush',
        victory: 'beam',
        gestures: ['peek', 'stretch', 'hello'],
    },
    joker: {
        miss: 'dizzy',
        idle: 'smirk',
        victory: 'wink',
        gestures: ['jig', 'wiggle', 'boing'],
    },
    star: {
        miss: 'gasp',
        idle: 'proud',
        victory: 'sparkle',
        gestures: ['bow', 'hello', 'boing'],
    },
} as const;
export const gesturesFor = (personality?: Personality) =>
    traits[personality ?? 'classic'].gestures;
export function expressionFor(
    mood: Mood,
    personality?: Personality,
    motion?: PlummoMotion,
) {
    const trait = traits[personality ?? 'classic'];
    if (mood === 'rest') return 'sleep';
    if (mood === 'miss' || motion === 'miss') return trait.miss;
    if (mood === 'win' || motion === 'podium' || motion === 'points')
        return trait.victory;
    if (motion === 'answer') return 'proud';
    if (motion === 'resume' || mood === 'surprise' || motion === 'boing')
        return 'wow';
    if (mood === 'focus') return 'focus';
    switch (motion) {
        case 'peek':
            return 'blush';
        case 'stretch':
            return 'sleep';
        case 'wiggle':
        case 'jig':
            return 'wink';
        case 'bow':
            return 'sparkle';
        case 'hello':
            return trait.victory;
        default:
            return trait.idle;
    }
}
