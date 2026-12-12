import type { GameState, RoomState, Snapshot } from '@/types/rooms';

type RoomDelta = Omit<RoomState, 'ranking'> &
    Pick<Partial<RoomState>, 'ranking'>;

export function restoreSnapshot(
    data: Omit<Snapshot, 'room'> & { room: RoomDelta },
    previous: RoomState | null,
    game: GameState | null,
): Snapshot {
    const current = previous?.code === data.room.code ? previous : null;
    const ranking = data.room.ranking ?? current?.ranking;
    if (!ranking || (!current && data.game === undefined))
        throw new Error('Incomplete room snapshot');

    return {
        ...data,
        room: { ...data.room, ranking },
        game: data.game === undefined ? game : data.game,
    };
}
