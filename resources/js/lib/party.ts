import type { InjectionKey } from 'vue';

export const postParty: InjectionKey<
    (action: string, data?: Record<string, unknown>) => Promise<boolean>
> = Symbol('postParty');

export function wheelRotation(options: string[], choice: string | null) {
    const index = choice === null ? -1 : options.indexOf(choice);
    return options.length < 2 || index < 0
        ? 0
        : 4 * 360 - (index * 360) / options.length;
}

export function wheelRemaining(
    deadline: number | null,
    serverNow: number,
    reduced: boolean,
) {
    return reduced || deadline === null
        ? 0
        : Math.min(3, Math.max(0, deadline - serverNow));
}

export function partyStandings<T extends { id: number; name: string }>(
    players: T[],
    values: Record<number, number>,
) {
    const sorted = players
        .filter((p) => Object.hasOwn(values, p.id))
        .map((p) => ({ ...p, value: values[p.id] }))
        .sort((a, b) => b.value - a.value);
    return sorted.map((p) => ({
        ...p,
        rank: sorted.findIndex((row) => row.value === p.value) + 1,
    }));
}
