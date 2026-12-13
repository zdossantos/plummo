import { createApp, h, shallowRef, nextTick } from 'vue';
import BonusStage from '../../resources/js/components/BonusStage.vue';
import { bonusScenes } from '../../resources/js/lib/bonus-scenes';
import { bonusSoundFile } from '../../resources/js/lib/soundscape';
import '../../resources/css/bonus-stage.css';
const state = shallowRef({ events: [], theatre: false });
createApp({
    render: () => h(BonusStage, { ...state.value, room: null }),
}).mount('#app');
window.bonusPresentation = { bonusScenes, bonusSoundFile };
window.mountBonus = (kind, reaction = false) => {
    state.value = {
        theatre: false,
        events: [{ id: kind + reaction, kind, actorId: 1, at: 100, reaction }],
    };
    return nextTick();
};
window.showProps = (events) => {
    state.value = { theatre: true, events };
};
