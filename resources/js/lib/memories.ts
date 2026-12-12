import type { PartyAward, PartyMemories } from '@/types/memories';

export function currentMemory<T>(
    awards: T[],
    start: number | null,
    now: number,
) {
    if (start === null || now < start) return;
    return awards[Math.floor((now - start) / 6)];
}

export function shownAward(memory: PartyMemories | undefined, now: number) {
    if (!memory?.awards?.length) return;
    return currentMemory(
        memory.replay ? memory.awards : memory.awards.slice(0, 1),
        memory.start ?? null,
        now,
    );
}

export function photoSeats(count: number, withRecap = false) {
    return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / 4);
        const columns = Math.min(4, count - row * 4);
        return {
            x: 600 + ((index % 4) - (columns - 1) / 2) * 292,
            y: withRecap
                ? count > 4
                    ? 280 + row * 325
                    : 420
                : count > 4
                  ? 302 + row * 369
                  : 441,
        };
    });
}

export const recapStats = ['games', 'rounds', 'leadChanges'] as const;

export function awardLine(
    prize: PartyAward | undefined,
    players: { id: number; name: string }[],
    t: (key: string, values: Record<string, string | number>) => string,
) {
    if (!prize) return '';
    const participants = players.filter((player) =>
        prize.ids.includes(player.id),
    );
    if (participants.length !== prize.ids.length) return '';
    const names = participants.map((p) => p.name).join(', ');
    return t(
        (prize.ids.length > 1 ? 'share_' : 'say_') +
            prize.kind +
            (prize.value === 1 ? '_one' : ''),
        {
            names,
            value: prize.value,
            total: prize.total,
        },
    );
}
