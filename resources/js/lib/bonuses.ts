import type { Stroke } from '@/types/rooms';
import type { BonusEffect, BonusReceipt } from '@/types/rooms';

export function activeBonusEffects(
    effects: BonusEffect[],
    now: number,
    phase: string,
) {
    if (!['answer', 'drawing', 'writing', 'voting'].includes(phase)) return [];
    return effects.filter(
        (effect) =>
            (phase !== 'voting' ||
                !['accent', 'sneeze', 'translator', 'advert'].includes(
                    effect.kind,
                )) &&
            (effect.expiresAt === null || effect.expiresAt > now),
    );
}

export function bonusChoices(
    choices: string[],
    effects: BonusEffect[],
    now: number,
) {
    const items = choices.map((choice, index) => ({ choice, index }));
    const dice = effects.find(
        (effect) =>
            effect.kind === 'dice' &&
            effect.expiresAt !== null &&
            effect.expiresAt > now,
    );
    if (!dice || items.length < 2) return items;
    // A deterministic rotation changes every two seconds, without moving answer IDs.
    const step = Math.min(
        4,
        Math.max(0, Math.floor((now - dice.startedAt) / 2)),
    );
    const offset =
        items.length === 2 ? (step + 1) % 2 : 1 + (step % (items.length - 1));
    return [...items.slice(offset), ...items.slice(0, offset)];
}

export class BonusReceiptTracker<
    T extends { id: string; at: number } = BonusReceipt,
> {
    private gameId: number | null = null;
    private seen = new Map<string, number>();
    private reconnecting = false;

    observe(
        gameId: number,
        receipts: T[],
        now: number,
        connected: boolean,
    ): T[] {
        if (this.gameId !== gameId) {
            this.gameId = gameId;
            this.seen.clear();
        }
        if (!connected) {
            this.reconnecting = true;
            return [];
        }
        // Match the server replay window, including repeated events in one batch.
        for (const [id, at] of this.seen) {
            if (now - at >= 8) this.seen.delete(id);
        }
        const fresh: T[] = [];
        for (const receipt of receipts) {
            const age = now - receipt.at;
            if (age < -1 || age >= 3 || this.seen.has(receipt.id)) continue;
            this.seen.set(receipt.id, receipt.at);
            fresh.push(receipt);
        }
        if (this.reconnecting) {
            this.reconnecting = false;
            return [];
        }
        return fresh;
    }
}

export function eatenQuestion(question: string, active: boolean): string {
    if (!active) return question;
    const words = question.match(/[\p{L}\p{N}]+/gu) ?? [];
    const candidate =
        words.slice(1).find((word) => word.length >= 6) ??
        words.find((word) => word.length >= 4);
    return candidate ? question.replace(candidate, '▰▰▰▰') : question;
}

export function bonusStrokePoints(
    points: [number, number][],
    active: boolean,
    tool: string,
): [number, number][] {
    if (!active || tool !== 'brush') return points;
    return points.map(([x, y]) => [
        Math.min(1, Math.max(0, x + 0.024 * Math.sin(y * 90))),
        Math.min(1, Math.max(0, y + 0.036 * Math.sin(x * 70))),
    ]);
}

export function bonusPlaybackRate(effects: BonusEffect[], now: number): number {
    return effects.some(
        (e) =>
            e.kind === 'speed' && (e.expiresAt === null || e.expiresAt > now),
    )
        ? 1.5
        : 1;
}

/** Resolve unsent preview geometry once, before raster fill. */
export function bonusRenderedStroke(stroke: Stroke): Stroke {
    const { clumsy, bonusWidth, ...canonical } = stroke;
    return {
        ...canonical,
        width: bonusWidth ?? stroke.width,
        points: bonusStrokePoints(
            stroke.points,
            clumsy ?? false,
            stroke.tool ?? 'brush',
        ),
    };
}

export const helpfulBonus = (kind: string) =>
    [
        'shield',
        'soap',
        'boomerang',
        'pinata',
        'karma',
        'reflect',
        'shell',
        'insurance',
        'jackpot',
        'second_life',
        'comeback',
        'fifty',
        'all_in',
        'freeze',
        'extension',
        'overtime',
        'last_breath',
        'borrow',
    ].includes(kind);

export function showPocket(game: { type: string; phase: string }) {
    if (game.phase === 'results') return false;
    return (
        game.phase === 'voting' || !['tribunal', 'impostor'].includes(game.type)
    );
}
