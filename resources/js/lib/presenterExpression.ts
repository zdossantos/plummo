import type { PlummoMotion } from './plummo-motion';

type Expression = {
    face:
        | 'warm'
        | 'focused'
        | 'curious'
        | 'surprised'
        | 'playful'
        | 'proud'
        | 'rivalry'
        | 'comeback'
        | 'neutral';
    motion: PlummoMotion;
};

export function presenterExpression(id: string | null): Expression {
    const n = id && /^FR\d{3}$/.test(id) ? Number(id.slice(2)) : 0;
    if (!n || n > 700) return { face: 'neutral', motion: 'idle' };
    if (n >= 697) return { face: 'proud', motion: 'podium' };
    if (n >= 676) return { face: 'playful', motion: 'wiggle' };
    if (n >= 670) return { face: 'surprised', motion: 'answer' };
    if (n >= 651) return { face: 'curious', motion: 'wiggle' };
    if (n >= 645) return { face: 'proud', motion: 'podium' };
    if (n >= 626) return { face: 'playful', motion: 'points' };
    if (n >= 605) return { face: 'focused', motion: 'boing' };
    if (n >= 601) return { face: 'warm', motion: 'hello' };
    if ([115, 436, 437].includes(n))
        return { face: 'rivalry', motion: 'stretch' };
    if (
        [111, 117, 118, 477, 478, 479, 480].includes(n) ||
        (n >= 453 && n <= 460)
    )
        return { face: 'comeback', motion: 'points' };
    const first = n <= 150;
    if (n <= (first ? 10 : 165)) return { face: 'warm', motion: 'hello' };
    if (n <= (first ? 20 : 185)) return { face: 'warm', motion: 'wiggle' };
    if (n <= (first ? 30 : 200)) return { face: 'focused', motion: 'boing' };
    if (n <= (first ? 45 : 210) || (n >= 581 && n <= 595))
        return { face: 'curious', motion: 'wiggle' };
    if (n <= (first ? 70 : 305)) return { face: 'curious', motion: 'boing' };
    if (n <= (first ? 80 : 330)) return { face: 'focused', motion: 'stretch' };
    if (n <= (first ? 95 : 385)) return { face: 'surprised', motion: 'answer' };
    if (n <= (first ? 110 : 430)) return { face: 'playful', motion: 'points' };
    if (n <= (first ? 120 : 480)) return { face: 'surprised', motion: 'boing' };
    if (n <= (first ? 135 : 510)) return { face: 'proud', motion: 'podium' };
    if (n <= (first ? 145 : 530)) return { face: 'playful', motion: 'resume' };
    return { face: 'playful', motion: 'wiggle' };
}
