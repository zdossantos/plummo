export const reactions = ['😂', '😱', '👏', '🤡', '❤️', '🔥', '👀', '💀'];
export function needsSound(program: string[], step: number, ready?: boolean) {
    return program[step] === 'blind_test' && !ready;
}
export function ovation(
    chats: ({ message: string; expiresAt: number } | null | undefined)[],
    now: number,
) {
    const counts = new Map<string, number>();
    for (const chat of chats) {
        if (!chat || chat.expiresAt <= now || !reactions.includes(chat.message))
            continue;
        counts.set(chat.message, (counts.get(chat.message) ?? 0) + 1);
    }
    const top = Math.max(2, ...counts.values());
    const winners = [...counts].filter(([, n]) => n === top);
    return winners.length === 1 ? winners[0][0] : null;
}
