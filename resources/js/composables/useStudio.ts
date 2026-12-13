import { watch } from 'vue';
import { studioCue, type StudioCue } from '@/lib/studio';
import type { GameState, RoomState } from '@/types/rooms';

export function useStudio(
    props: {
        game: GameState | null;
        room: RoomState | null;
        connected: boolean;
    },
    onCue: (cue: StudioCue) => void,
) {
    watch(
        () => ({
            game: props.game,
            party: props.room?.party,
            connected: props.connected,
        }),
        (current, previous) => {
            if (document.hidden || !current.connected || !previous.connected)
                return;
            const cue = studioCue(current.party, current.game, previous);
            if (cue) onCue(cue);
        },
    );
}
