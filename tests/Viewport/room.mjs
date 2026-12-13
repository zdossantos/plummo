import { ref } from 'vue';
export function useRoom(code, initial) {
    const room = ref(initial.room),
        game = ref(initial.game),
        connected = ref(true);
    window.snapshot = (r, g = null, c = true) => {
        room.value = r;
        game.value = g;
        connected.value = c;
    };
    return {
        room,
        game,
        connected,
        seconds: ref(30),
        serverNow: ref(100),
        closed: ref(false),
        error: ref(null),
    };
}
