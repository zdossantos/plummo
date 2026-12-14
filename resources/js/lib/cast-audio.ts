import type { GameType } from '@/types/rooms';
import type { Personality } from '@/types/memories';

// Each note glides between two semitone offsets over a duration in ms.
type Note = [number, number, number];
const motifs: Record<string, Note[][]> = {
    welcome: [
        [
            [0, 5, 115],
            [4, 2, 145],
        ],
        [
            [-4, 2, 95],
            [5, 7, 125],
        ],
        [
            [0, -3, 75],
            [0, 5, 90],
            [7, 4, 125],
        ],
    ],
    love: [
        [
            [0, 3, 155],
            [4, 7, 200],
        ],
        [
            [5, 2, 125],
            [2, 5, 115],
            [7, 9, 180],
        ],
        [
            [-2, 7, 240],
            [7, 5, 120],
        ],
    ],
    dance: [
        [
            [0, -5, 90],
            [7, 2, 85],
            [0, -5, 110],
        ],
        [
            [0, 2, 75],
            [5, 7, 130],
            [2, 0, 85],
            [7, 5, 90],
        ],
        [
            [5, 0, 150],
            [7, 0, 70],
            [9, 7, 105],
        ],
    ],
    five: [
        [
            [0, -9, 70],
            [7, -2, 110],
        ],
        [
            [-3, -8, 75],
            [4, -4, 75],
            [9, 0, 105],
        ],
        [
            [5, -7, 115],
            [9, 5, 80],
        ],
    ],
    jump: [
        [[-8, 12, 215]],
        [
            [-5, -8, 75],
            [-7, 10, 205],
            [10, 6, 80],
        ],
        [
            [-9, 3, 95],
            [2, 12, 155],
        ],
    ],
    confused: [
        [
            [0, -2, 130],
            [-3, 7, 175],
        ],
        [
            [-2, 2, 95],
            [0, -4, 110],
            [-4, 5, 150],
        ],
        [[-5, 6, 240]],
    ],
    cheer: [
        [
            [0, 2, 95],
            [4, 5, 95],
            [7, 12, 180],
        ],
        [
            [-3, 4, 145],
            [4, 9, 205],
        ],
        [
            [0, 0, 75],
            [0, 2, 75],
            [7, 9, 110],
            [12, 10, 165],
        ],
    ],
    link: [
        [
            [0, 5, 145],
            [7, 2, 145],
        ],
        [
            [2, -3, 120],
            [-3, 4, 160],
        ],
        [
            [-5, 0, 95],
            [0, 4, 100],
            [4, 0, 140],
        ],
    ],
    pass: [
        [
            [0, 4, 85],
            [4, 7, 85],
            [7, 9, 90],
        ],
        [
            [-3, 2, 105],
            [2, 9, 125],
        ],
        [
            [5, 0, 80],
            [2, 5, 80],
            [7, 12, 100],
        ],
    ],
    laugh: [
        [
            [5, -2, 95],
            [3, -4, 85],
            [1, -6, 95],
        ],
        [
            [7, 0, 90],
            [4, -5, 145],
        ],
        [
            [7, 1, 75],
            [7, 1, 75],
            [4, 0, 75],
            [2, -3, 120],
        ],
    ],
    shock: [
        [
            [-4, 9, 110],
            [9, 8, 90],
        ],
        [[2, 12, 140]],
        [
            [0, 8, 80],
            [2, 11, 115],
        ],
    ],
    tease: [
        [
            [5, 2, 130],
            [3, -4, 195],
        ],
        [
            [0, 7, 95],
            [7, -5, 200],
        ],
        [
            [4, 0, 80],
            [4, 0, 80],
            [7, -3, 175],
        ],
    ],
    cry: [
        [[4, -7, 290]],
        [
            [5, 0, 135],
            [0, -8, 245],
        ],
        [
            [3, -1, 115],
            [2, -3, 125],
            [0, -9, 175],
        ],
    ],
    duel: [
        [
            [0, -5, 105],
            [5, 0, 105],
            [0, -7, 140],
        ],
        [
            [-4, 0, 150],
            [4, -3, 195],
        ],
        [
            [-3, 0, 90],
            [-3, 0, 90],
            [5, -5, 130],
        ],
    ],
    finale: [
        [
            [0, 2, 90],
            [4, 5, 90],
            [7, 9, 95],
            [12, 12, 205],
        ],
        [
            [-5, 0, 105],
            [2, 7, 120],
            [9, 12, 215],
        ],
        [
            [0, 0, 80],
            [7, 5, 80],
            [9, 7, 95],
            [12, 9, 220],
        ],
    ],
};
const groups: Record<string, string> = {
    clap: 'five',
    party: 'dance',
    buddies: 'link',
    comeback: 'cheer',
    overtake: 'jump',
    streak: 'cheer',
    ready: 'welcome',
};

const opening: Partial<Record<GameType, string>> = {
    quiz: 'confused',
    drawing: 'laugh',
    tribunal: 'shock',
    impostor: 'tease',
    bluff: 'cry',
};

export function castCue(kind: string, game?: GameType) {
    // Bonus impacts already have their own effects. Keep blind tests clear.
    if (game === 'blind_test' || kind === 'attack' || kind === 'block') return;
    if (kind === 'start') return game && opening[game];
    return kind;
}

export function nextTake() {
    const positions = new Map<string, number>();
    return (key: string) => {
        const take = positions.get(key) ?? Math.floor(Math.random() * 3);
        positions.set(key, (take + 1) % 3);
        return take;
    };
}

export function castPhrase(
    kind: string,
    trait: Personality | undefined,
    take: number,
) {
    const pitch = { classic: 510, shy: 640, joker: 390, star: 760 }[
        trait ?? 'classic'
    ];
    const notes = (motifs[groups[kind] ?? kind] ?? motifs.welcome)[take];
    let start = 0;
    return notes.map(([a, b, ms]) => {
        const duration = ms / 1000;
        const note = {
            start,
            duration,
            from: pitch * 2 ** (a / 12),
            to: pitch * 2 ** (b / 12),
        };
        start +=
            duration +
            (trait === 'shy' ? 0.054 : trait === 'joker' ? 0.018 : 0.032);
        return note;
    });
}

export function playCast(
    output: AudioNode,
    kind: string,
    trait: Personality | undefined,
    take: number,
    pan: number,
) {
    const ctx = output.context,
        at = ctx.currentTime;
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    stereo.connect(output);
    for (const { start, duration, from, to } of castPhrase(kind, trait, take)) {
        const time = at + start;
        const tone = ctx.createOscillator(),
            gain = ctx.createGain();
        tone.type = trait === 'joker' ? 'triangle' : 'sine';
        tone.frequency.setValueAtTime(from, time);
        tone.frequency.exponentialRampToValueAtTime(to, time + duration);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.45, time + 0.009);
        gain.gain.linearRampToValueAtTime(0.3, time + duration * 0.52);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        tone.connect(gain).connect(stereo);
        tone.start(time);
        tone.stop(time + duration);
    }
}
