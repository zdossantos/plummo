export type PartyAward = {
    kind: 'climb' | 'majority' | 'bluff';
    ids: number[];
    value: number;
    total: number;
};
export type Personality = 'shy' | 'joker' | 'star';
export type PartyMemories = {
    personalities?: Record<number, Personality>;
    owned?: { game_id: number; round: number }[];
    gameId?: number;
    awards?: PartyAward[];
    replay?: boolean;
    start?: number | null;
};
