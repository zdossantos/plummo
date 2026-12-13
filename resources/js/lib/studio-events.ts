import type { RoomState, GameState } from '@/types/rooms';
import { ready } from './theatre';
import { studioCue, type StudioCue } from './studio';
import type samples from './studio-samples.json';

export type StudioEvent = StudioCue | keyof typeof samples | 'chat';
type Frame = { room: RoomState | null; game: GameState | null };

export function quietStage({ room, game }: Frame) {
    const duel = room?.party?.duel;
    return (
        duel?.twist === 'silent' ||
        duel?.stage === 'play' ||
        (game?.type === 'blind_test' &&
            ['answer', 'reveal'].includes(game.phase))
    );
}

// Only the most important public change in a snapshot gets the foreground.
export function studioEvent(current: Frame, before: Frame): StudioEvent | null {
    const { room, game } = current;
    const previous = before.game;
    const old = before.room;
    if (
        !room ||
        room.code !== old?.code ||
        quietStage(current) ||
        [game?.phase, previous?.phase].some(
            (p) => p === 'paused' || p === 'resuming',
        )
    )
        return null;
    const party = room.party;
    const cue = studioCue(party, game, { game: previous, party: old.party });
    if (cue === 'reveal' && game) {
        if ('canceled' in game.round && game.round.canceled) return 'page';
        if (game.type === 'tribunal') return 'gavel';
        if (
            'correct' in game.round &&
            game.round.correct != null &&
            game.round.answers
        ) {
            const answers = Object.values(game.round.answers);
            if (answers.length)
                return answers.includes(game.round.correct)
                    ? 'correct'
                    : 'miss';
        }
    }
    if (cue) return cue;
    if (party?.duel?.stage !== old.party?.duel?.stage && party?.duel)
        return party.duel.stage === 'result' ? 'reveal' : 'round';
    if (party?.phase !== old.party?.phase) {
        if (party?.phase === 'wheel') return 'wheel';
        if (party?.phase === 'break') return 'page';
        if (party?.phase === 'ready') return 'round';
    }
    if (party?.poll && party.poll.count > (old.party?.poll?.count ?? 0))
        return 'set';
    if (game) {
        if (game.id !== previous?.id) return null;
        if (game.round.number > previous.round.number) return 'round';
        if (game.phase !== previous.phase) {
            switch (game.phase) {
                case 'speaking_first':
                case 'speaking_second':
                    return 'floor';
                case 'voting':
                    return 'vote';
                case 'answer':
                case 'drawing':
                    return 'round';
                case 'presenting':
                case 'writing':
                case 'selecting':
                    return 'page';
            }
        }
        if (
            game.type === 'drawing' &&
            previous.type === 'drawing' &&
            game.phase === 'drawing'
        ) {
            const { guesses, canvas } = game.round;
            if (
                guesses?.some(
                    (g) =>
                        g.found &&
                        !previous.round.guesses?.some(
                            (p) => p.found && p.playerId === g.playerId,
                        ),
                )
            )
                return 'found';
            if (canvas.length > previous.round.canvas.length)
                return canvas.at(-1)?.tool === 'erase' ? 'erase' : 'pencil';
        }
        if (
            'index' in game.round &&
            'index' in previous.round &&
            game.round.index > previous.round.index
        )
            return 'page';
        return null;
    }
    if (
        room.players.some(
            (p) =>
                p.status === 'connected' &&
                !old.players.some((o) => o.id === p.id),
        )
    )
        return 'join';
    if (
        room.players.some(
            (p) =>
                ready(room, p) &&
                !old.players.some((o) => o.id === p.id && ready(old, o)),
        )
    )
        return 'ready';
    if (room.setupRevision !== old.setupRevision) return 'set';
    if (
        room.players.some(
            (p) =>
                p.chat &&
                p.chat.expiresAt !==
                    old.players.find((o) => o.id === p.id)?.chat?.expiresAt,
        )
    )
        return 'chat';
    return null;
}
