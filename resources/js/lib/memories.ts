import type { PartyMemories } from '@/types/memories';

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

export function photoSeats(count: number) {
    return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / 4);
        const columns = Math.min(4, count - row * 4);
        return {
            x: 600 + ((index % 4) - (columns - 1) / 2) * 292,
            y: count > 4 ? 302 + row * 369 : 441,
        };
    });
}
