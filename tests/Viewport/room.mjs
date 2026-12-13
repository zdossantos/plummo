import { ref } from 'vue';
export function useRoom(code, initial) {
    const room = ref(initial.room),
        game = ref(initial.game),
        connected = ref(true);
    const seconds = ref(30);
    window.countdown = (remaining) => {
        seconds.value = remaining;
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
        serverNow: ref(100),
        closed: ref(false),
        error: ref(null),
    };
}
