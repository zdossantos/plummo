import type { GameType, GameSetupState } from '@/types/rooms';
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
