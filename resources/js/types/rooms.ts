import type { PartyMemories } from '@/types/memories';
export type BonusKind =
    | 'bomb'
    | 'poison'
    | 'confiscate'
    | 'magnet'
    | 'jackpot'
    | 'wager'
    | 'vampire'
    | 'karma'
    | 'shell'
    | 'pickpocket'
    | 'mine'
    | 'breaker'
    | 'reflect'
    | 'sabotage'
    | 'second_life'
    | 'comeback'
    | 'heist'
    | 'circuit'
    | 'steal'
    | 'fifty'
    | 'revenge'
    | 'all_in'
    | 'insurance'
    | 'duel'
    | 'bounty'
    | 'bolt'
    | 'dice'
    | 'squatter'
    | 'artist'
    | 'accent'
    | 'sneeze'
    | 'stamp'
    | 'paint'
    | 'shield'
    | 'soap'
    | 'boomerang'
    | 'pinata'
    | 'washer'
    | 'lock'
    | 'mystery'
    | 'bubbles'
    | 'photobomb'
    | 'jelly'
    | 'strike'
    | 'leak'
    | 'freeze'
    | 'extension'
    | 'watch'
    | 'overtime'
    | 'last_breath'
    | 'alarm'
    | 'borrow'
    | 'translator'
    | 'advert'
    | 'scratch'
    | 'speed'
    | 'singer'
    | 'missing_word'
    | 'alphabet'
    | 'curtain'
    | 'giant'
    | 'mirror'
    | 'clumsy';
export type BonusItem = { id: string; kind: BonusKind; canUse?: boolean };
export type BonusEffect = BonusItem & {
    actorId: number;
    startedAt: number;
    expiresAt: number | null;
};
export type BonusReceipt = BonusItem & { recipientId: number; at: number };
export type BonusState = {
    eliminated?: number[];
    deltas?: Record<number, number>;
    enabled: boolean;
    clock?: { frozenValue: number } | null;
    inventory: BonusItem[];
    canUse: boolean;
    effects: BonusEffect[];
    receipts: BonusReceipt[];
    pending?: BonusItem | null;
    launches?: (BonusItem & {
        at: number;
        actorId: number;
        targetId?: number;
        reaction?: boolean;
        deflected?: boolean;
    })[];
};
export type GameType =
    | 'quiz'
    | 'blind_test'
    | 'drawing'
    | 'phrase'
    | 'mini_games'
    | 'tribunal'
    | 'bluff'
    | 'social'
    | 'affinity'
    | 'impostor'
    | 'connection'
    | 'confession'
    | 'chain';
type ConnectionVariant = 'duo' | 'telepathy' | 'original' | 'unanimous';
export type GameSetupState = {
    variant?: ConnectionVariant | 'mixed';
    intimacy?: 'light' | 'bold';
    type: GameType;
    packs?: number[];
    trials?: MiniTrial[];
    rounds: number;
    duration: number;
    allow_repeats?: boolean;
    bonuses?: boolean;
};
export type Player = {
    ready?: boolean;
    id: number;
    name: string;
    color: string;
    accessories: string[];
    score: number;
    chat: { message: string; expiresAt: number } | null;
    status: 'connected' | 'disconnected' | 'waiting' | 'left';
};
export type DuelState = {
    champion?: number | null;
    round?: number;
    finished?: boolean;
    stage: 'predict' | 'play' | 'result';
    kind: 'focus' | 'reflex' | 'math' | 'memory' | 'bluff' | 'odd';
    pair: number[];
    twist: string;
    reason: string;
    eligible: boolean;
    agentRole: boolean;
    mine: number | null;
    sequence?: number[];
    solution?: number;
    options?: (number | string)[];
    go?: number;
    prompt?: number | string;
    winners?: number[];
};
export type EncoreOption = 'last' | 'express' | 'again' | 'stop';
export type PartyState = {
    single?: boolean;
    poll?: {
        totals: Partial<Record<EncoreOption, number>>;
        count: number;
        choice: EncoreOption | null;
        winner: EncoreOption | null;
    };
    rivals?: number[];
    duelStars?: Record<number, number>;
    duel?: DuelState;
    event?: string | null;
    spotlight?: number;
    tandem?: number[];
    oracle?: Record<number, number>;
    stars?: Record<number, number>;
    outcome?: number[];
    pick?: number | null;
    interlude?: string;
    encore?: boolean;
    id: string;
    mode: 'free' | 'express' | 'coop' | 'duel';
    format?: 'apero' | 'grande' | 'nuit';
    mood?: 'chill' | 'friends' | 'chaos' | 'family' | 'competition' | 'bonding';
    trials?: (string | null)[];
    phase: 'wheel' | 'ready' | 'playing' | 'break' | 'awards' | 'waiting';
    options: string[];
    choice: string | null;
    deadline: number | null;
    step: number;
    program: string[];
    scores: Record<number, number>;
    race: Record<number, number>;
    wins: number;
    attempts: number;
    coopWon?: boolean;
    mission: string | null;
    reveals: {
        player: number;
        text: string;
        canVote?: boolean;
        result?: 'won' | 'missed' | 'undecided' | null;
    }[];
    missions: boolean;
    finale: boolean;
    ready: number[];
};
export type RoomState = {
    memories?: PartyMemories;
    party?: PartyState | null;
    entryLocked: boolean;
    chatEnabled: boolean;
    gameSetup?: GameSetupState | null;
    setupRevision?: number;
    audioReady?: boolean;
    code: string;
    capacity: number;
    occupied: number;
    chiefId: number | null;
    players: Player[];
    pointTarget: number | null;
    ranking: (Player & { rank: number })[];
};
export type ChoiceGame = {
    bonuses?: BonusState;
    id: number;
    settings: {
        packs: number[];
        rounds: number;
        duration: number;
        allow_repeats?: boolean;
        bonuses?: boolean;
    };
    exhausted: boolean;
    targetReached: boolean;
    type: 'quiz' | 'blind_test';
    phase: 'answer' | 'reveal' | 'paused' | 'resuming' | 'results';
    deadline: number;
    scores: Record<number, number>;
    round: {
        number: number;
        total: number;
        question: string;
        audio: string | null;
        answers?: Record<number, number>;
        choices: string[];
        correct: number | null;
        awards: Record<number, number>;
    };
    me: {
        eligible: boolean;
        answered: boolean;
        choice: number | null;
        points: number | null;
    } | null;
};
export type Stroke = {
    clumsy?: boolean;
    bonusWidth?: number;
    tool?: 'brush' | 'fill' | 'erase';
    spans?: [number, number, number][];
    id: number;
    color: string;
    width: number;
    points: [number, number][];
};
export type DrawingGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'drawing';
    phase:
        | 'selecting'
        | 'drawing'
        | 'artist_missing'
        | 'waiting'
        | 'reveal'
        | 'paused'
        | 'resuming'
        | 'results';
    round: {
        number: number;
        total: number;
        tour: number;
        guesses?: { playerId: number; text: string | null; found: boolean }[];
        artistId: number;
        word: string | null;
        canvas: Stroke[];
        canvasHeight?: number;
        revision: number;
        awards: Record<number, number>;
    };
    me: {
        eligible: boolean;
        found: boolean;
        near: boolean;
        points: number;
        words: string[];
        word: string | null;
        canDraw: boolean;
        canSkip: boolean;
        votedSkip: boolean;
        canGuess: boolean;
    } | null;
};
export type PhraseGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'phrase';
    phase:
        | 'writing'
        | 'presenting'
        | 'voting'
        | 'reveal'
        | 'paused'
        | 'resuming'
        | 'results';
    round: {
        number: number;
        total: number;
        prompt: string;
        entries: {
            id: string;
            text: string;
            author?: number;
            votes?: number;
            points?: number;
        }[];
        awards: Record<number, number>;
    };
    me: {
        eligible: boolean;
        draft: string;
        submitted: boolean;
        ownEntry: string | null;
        voted: boolean;
        choice: string | null;
        points: number | null;
    } | null;
};
export type MiniTrial = 'memory' | 'hide' | 'count' | 'cups' | 'author';
export type CupSwap = {
    at: number;
    duration: number;
    positions: [number, number];
};
type MiniScene = {
    residents?: string[];
    people?: { color: string; accessories: string[]; number: number }[];
    events?: { at: number; direction: number; side?: number; color: string }[];
    swaps?: CupSwap[];
    under?: number;
    color?: string;
};
export type MiniGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'mini_games' | 'confession' | 'connection';
    settings: ChoiceGame['settings'] & {
        trials: MiniTrial[];
        intimacy?: 'light' | 'bold';
    };
    phase: ChoiceGame['phase'] | 'observing' | 'writing' | 'waiting';
    round: Omit<ChoiceGame['round'], 'audio'> & {
        trial: MiniTrial | 'connection';
        variant?: ConnectionVariant;
        teams?: number[][];
        matches?: number[];
        links?: number[][];
        responses?: Record<number, string>;
        text: string | null;
        scene: MiniScene | null;
        elapsed: number;
        observeDuration: number;
        scenePhase: string;
        participants: number[];
    };
    me:
        | (NonNullable<ChoiceGame['me']> & {
              authorNumber: number | null;
              draft: string;
              submitted: boolean;
          })
        | null;
};
export type TribunalGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'tribunal';
    phase:
        | 'preparing'
        | 'speaking_first'
        | 'speaking_second'
        | 'voting'
        | 'waiting'
        | 'reveal'
        | 'paused'
        | 'resuming'
        | 'results';
    round: {
        number: number;
        total: number;
        tour: number;
        tours: number;
        question: string;
        advocates: [number, number];
        exhibit?: { strokes: Stroke[]; height: number } | null;
        speakerId: number | null;
        votes: Record<number, number>;
        counts: number[];
        awards: Record<number, number>;
        canceled: boolean;
    };
    me: {
        eligible: boolean;
        camp: number | null;
        canSpeak: boolean;
        canVote: boolean;
        answered: boolean;
        choice: number | null;
        points: number | null;
    } | null;
};
export type BluffGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'bluff';
    phase:
        | 'writing'
        | 'presenting'
        | 'voting'
        | 'waiting'
        | 'reveal'
        | 'paused'
        | 'resuming'
        | 'results';
    round: {
        number: number;
        total: number;
        question: string;
        index: number;
        entries: {
            id: string;
            text: string;
            own: boolean;
            correct: boolean | null;
            authors: number[];
            voters: number[];
        }[];
        awards: Record<number, number>;
    };
    me: {
        eligible: boolean;
        draft: string;
        submitted: boolean;
        foundTruth: boolean;
        canVote: boolean;
        answered: boolean;
        choice: string | null;
        points: number | null;
    } | null;
};
export type SocialGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'round' | 'me'
> & {
    type: 'social' | 'affinity' | 'impostor';
    phase:
        | 'preparing'
        | 'selecting'
        | 'voting'
        | 'reveal'
        | 'results'
        | 'paused'
        | 'resuming'
        | 'waiting';
    round: {
        number: number;
        total: number;
        question: string;
        candidates: (number | null)[];
        choices: string[];
        subject: number | null;
        solution: number | null;
        impostor: number | null;
        words: string[];
        totals: Record<number, number>;
        winners: number[];
        canceled: boolean;
        awards: Record<number, number>;
    };
    me: {
        eligible: boolean;
        answered: boolean;
        canVote: boolean;
        word: string | null;
        points: number | null;
    } | null;
};
type ChainEntry = { text: string | null; strokes: number[][][] };
export type ChainGameState = Omit<
    ChoiceGame,
    'type' | 'phase' | 'me' | 'round'
> & {
    type: 'chain';
    phase:
        | 'writing'
        | 'drawing'
        | 'answer'
        | 'reveal'
        | 'results'
        | 'paused'
        | 'resuming';
    me: {
        eligible: boolean;
        submitted: boolean;
        answered: boolean;
        previous: ChainEntry | null;
    } | null;
    round: {
        number: number;
        total: number;
        participants: number[];
        index: number;
        entries: (ChainEntry & { player: number })[];
        awards: Record<number, number>;
    };
};
export type GameState =
    | ChainGameState
    | SocialGameState
    | ChoiceGame
    | DrawingGameState
    | PhraseGameState
    | MiniGameState
    | TribunalGameState
    | BluffGameState;
export type DrawingSender = (
    action: string,
    values: Record<string, unknown>,
) => Promise<boolean>;
export type Snapshot = {
    canChat?: boolean;
    room: RoomState;
    me: Player | null;
    game?: GameState | null;
    serverTime?: number;
};
export type Accessory = {
    id: string;
    slot: string;
    front: string;
    back?: string;
    coversPlumes?: boolean;
};
export type Catalog = {
    colors: { id: string; color: string; light: string; dark: string }[];
    accessories: Accessory[];
    slots?: string[];
};
