export type PartyAward = {
    kind: 'climb' | 'majority' | 'bluff';
    ids: number[];
    value: number;
    total: number;
};
export type Personality = 'shy' | 'joker' | 'star';
export type PersonalAward = {
    title: string;
    titles: string[];
    wins: number;
    seconds: number;
    streak: number;
};
export type PartyMemories = {
    personal?: PersonalAward;
    personalities?: Record<number, Personality>;
    owned?: { game_id: number; round: number }[];
    gameId?: number;
    awards?: PartyAward[];
    recap?: PartyRecap | null;
    replay?: boolean;
    start?: number | null;
};

export type PartyRecap = {
    games: number;
    rounds: number;
    leadChanges: number;
    duel: { ids: [number, number]; changes: number } | null;
};
