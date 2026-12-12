import type { GameType, GameSetupState, MiniTrial } from '@/types/rooms';
export function stockIssue(
    type: GameType,
    songs: number | null,
    count: number,
    required: number,
) {
    if (type === 'blind_test' && (songs ?? 0) < 8)
        return 'blind_catalogue_small';
    return count < required ? 'contents_exhausted' : null;
}
export function setupKey(s: GameSetupState) {
    return JSON.stringify([
        s.type,
        s.rounds,
        s.duration,
        s.variant,
        s.intimacy,
        s.bonuses ?? false,
        s.allow_repeats ?? false,
        [...(s.packs ?? [])].sort(),
        [...(s.trials ?? [])].sort(),
    ]);
}
export function gameName(type: GameType) {
    const names: Partial<Record<GameType, string>> = {
        blind_test: 'blind_name',
        drawing: 'drawing_short',
        mini_games: 'mini_name',
        phrase: 'phrase_short',
    };
    return names[type] ?? type + '_name';
}

// Display order and initial values for the host. Laravel validates the final setup.
export const gameModes = {
    social: { minimum: 3, rounds: 5, duration: 15 },
    affinity: { minimum: 3, rounds: 1, duration: 15 },
    impostor: { minimum: 4, rounds: 5, duration: 15 },
    chain: { minimum: 4, rounds: 4, duration: 30 },
    bluff: { minimum: 3, rounds: 5, duration: 60 },
    tribunal: { minimum: 3, rounds: 1, duration: 20 },
    quiz: { minimum: 1, rounds: 5, duration: 30 },
    blind_test: { minimum: 1, rounds: 10, duration: 30 },
    drawing: { minimum: 2, rounds: 1, duration: 90 },
    mini_games: { minimum: 1, rounds: 10, duration: 20 },
    connection: { minimum: 2, rounds: 5, duration: 20 },
    confession: { minimum: 3, rounds: 1, duration: 15 },
    phrase: { minimum: 3, rounds: 1, duration: 60 },
} satisfies Record<
    GameType,
    { minimum: number; rounds: number; duration: number }
>;

export function orderedModes(current: GameType, players: number) {
    const others = (Object.keys(gameModes) as GameType[]).filter(
        (type) => type !== current,
    );
    return [
        current,
        ...others.filter((type) => gameModes[type].minimum <= players),
        ...others.filter((type) => gameModes[type].minimum > players),
    ];
}

export function usesPacks(type: GameType) {
    return !['chain', 'confession', 'connection', 'mini_games'].includes(type);
}

export function setupSelection(
    type: GameType,
    packs: number[],
    repeats: boolean,
    trials: MiniTrial[],
) {
    if (type === 'mini_games') return { trials };
    return usesPacks(type)
        ? { packs, allow_repeats: repeats }
        : { packs: [], allow_repeats: false };
}

export function requiredContents(
    type: GameType,
    players: number,
    rounds: number,
    singleRound: boolean,
) {
    const choices = type === 'drawing' ? 3 : 1;
    if (singleRound) return choices;
    const rotations = ['drawing', 'tribunal', 'affinity'].includes(type)
        ? players
        : 1;
    return choices * rotations * rounds;
}

export function estimatedMinutes(
    { type, rounds, duration }: GameSetupState,
    players: number,
) {
    // Include each mode's observation, voting and reveal phases in the preview.
    let seconds: number;
    switch (type) {
        case 'confession':
            seconds = 30 + players * (duration + 4);
            break;
        case 'social':
            seconds = rounds * (duration + 6);
            break;
        case 'connection':
            seconds = rounds * (duration + 8);
            break;
        case 'affinity':
            seconds = rounds * players * (2 * duration + 6);
            break;
        case 'impostor':
            seconds = rounds * (8 * players + duration + 6);
            break;
        case 'chain':
            seconds = rounds * duration + players * 8;
            break;
        case 'tribunal':
            seconds = rounds * players * (41 + 2 * duration);
            break;
        case 'drawing':
            seconds = rounds * players * (duration + 18);
            break;
        case 'bluff':
            seconds = rounds * (duration + (players + 1) * 3 + 33);
            break;
        case 'phrase':
            seconds = rounds * (duration + players * 12 + 33);
            break;
        case 'mini_games':
            seconds = rounds * (duration + 34);
            break;
        case 'quiz':
        case 'blind_test':
            seconds = rounds * (duration + 3);
            break;
    }
    return Math.ceil(seconds / 60);
}

export function setupLabels(type: GameType) {
    switch (type) {
        case 'quiz':
            return {
                launch: 'launch_quiz',
                available: 'available_questions',
                count: 'question_count',
                duration: 'answer_duration',
                start: 'start_game',
            };
        case 'blind_test':
            return {
                launch: 'launch_blind',
                available: 'available_clips',
                count: 'clip_count',
                duration: 'clip_duration',
                start: 'start_blind',
            };
        case 'drawing':
            return {
                launch: 'launch_drawing',
                available: 'available_words',
                count: 'drawing_tours',
                duration: 'drawing_duration',
                start: 'start_drawing',
            };
        case 'phrase':
            return {
                launch: 'launch_phrase',
                available: 'available_phrases',
                count: 'phrase_tours',
                duration: 'phrase_duration',
                start: 'start_phrase',
            };
        case 'mini_games':
            return {
                launch: 'launch_mini',
                available: 'mini_selected',
                count: 'mini_count',
                duration: 'mini_duration',
                start: 'start_mini',
            };
        case 'tribunal':
            return {
                launch: 'launch_tribunal',
                available: 'tribunal_topics',
                count: 'tribunal_tours',
                duration: 'tribunal_duration',
                start: 'start_tribunal',
            };
        case 'bluff':
            return {
                launch: 'launch_bluff',
                available: 'available_bluffs',
                count: 'bluff_rounds',
                duration: 'bluff_duration',
                start: 'start_bluff',
            };
        default:
            return {
                launch: gameName(type),
                available: 'tribunal_topics',
                count: type === 'affinity' ? 'tribunal_tours' : 'bluff_rounds',
                duration:
                    type === 'connection' ? 'mini_duration' : 'social_duration',
                start: type + '_start',
            };
    }
}
