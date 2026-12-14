import { ref } from 'vue';
export function useRoom(code, initial) {
    const room = ref(initial.room),
        game = ref(initial.game),
        connected = ref(true);
    const closed = ref(false);
    window.closeRoom = () => {
        closed.value = true;
    };
    const seconds = ref(30);
    const serverNow = ref(100);
    window.countdown = (remaining) => {
        seconds.value = remaining;
        if (game.value) serverNow.value = game.value.deadline - remaining;
    };
    window.snapshot = (r, g = null, c = true) => {
        room.value = r;
        game.value = g;
        connected.value = c;
    };
    return {
        room,
        game,
        connected,
        seconds,
        serverNow,
        closed,
        error: ref(null),
    };
}
