import { computed, ref, watch, onUnmounted } from 'vue';
import {
    useDocumentVisibility,
    usePreferredReducedMotion,
    useIntervalFn,
} from '@vueuse/core';
import { CastDirector, leaderOf, type Scene } from '@/lib/cast';
import type { GameState, RoomState, Player } from '@/types/rooms';
import type { Act } from '@/lib/presenterAct';
import type { Personality } from '@/types/memories';
import catalog from '../../../public/plummo/catalog.json';

const heads = new Set(
    catalog.accessories.filter((a) => a.slot === 'head').map((a) => a.id),
);
const faces: Record<string, string> = {
    laugh: 'laugh',
    tease: 'smirk',
    love: 'beam',
    clap: 'laugh',
    shock: 'gasp',
    cry: 'oops',
    dance: 'wink',
    five: 'laugh',
    party: 'sparkle',
    jump: 'wow',
    welcome: 'beam',
    confused: 'oops',
    pass: 'wink',
    streak: 'proud',
    comeback: 'sparkle',
    overtake: 'wink',
    duel: 'smirk',
    attack: 'smirk',
    block: 'wink',
    nap: 'sleep',
    trip: 'dizzy',
    chase: 'smirk',
    camera: 'wink',
    buddies: 'beam',
    link: 'sparkle',
    swap: 'wow',
    stretch: 'sleep',
    sit: 'blush',
    fidget: 'smirk',
    mimic: 'wow',
    watch: 'wow',
    envy: 'oops',
    receive: 'beam',
    prank: 'wink',
};
export function useCast(
    props: {
        room: RoomState;
        game: GameState | null;
        connected: boolean;
        serverNow: number;
    },
    pop: (pan: number, trait: Personality | undefined, kind: string) => void,
) {
    const director = new CastDirector();
    const scene = ref<Scene | null>(null);
    const visible = useDocumentVisibility(),
        motion = usePreferredReducedMotion();
    const online = computed(() =>
        props.room.players.filter((p) => p.status === 'connected'),
    );
    const leader = computed(() => leaderOf(props.room));
    const live = computed(
        () =>
            props.connected &&
            visible.value === 'visible' &&
            !['paused', 'resuming'].includes(props.game?.phase ?? ''),
    );
    let paper = false;
    let timer: ReturnType<typeof setTimeout>;
    function play(s: Scene | null, audio = false) {
        clearTimeout(timer);
        paper = s?.kind === 'finale' && Math.random() < 0.15;
        scene.value = s;
        if (!s) return;
        if (audio) {
            const i = online.value.findIndex((p) => p.id === s.actor);
            if (i >= 0)
                pop(
                    ((i + 0.5) / online.value.length - 0.5) * 1.3,
                    props.room.memories?.personalities?.[s.actor],
                    s.kind,
                );
        }
        timer = setTimeout(
            () => (scene.value = null),
            s.kind === 'finale' ? 4000 : 2100,
        );
    }
    watch(
        [() => props.room, () => props.game, live],
        ([room, game, active], previous) => {
            const cue = director.observe(room, game, props.serverNow, active);
            if (
                cue ||
                !active ||
                game?.phase !== previous[1]?.phase ||
                room.party?.duel?.stage !== previous[0]?.party?.duel?.stage
            )
                play(
                    cue,
                    !!cue &&
                        ![
                            'attack',
                            'block',
                            'start',
                            'finale',
                            'duel',
                        ].includes(cue.kind),
                );
        },
        { immediate: true, flush: 'post' },
    );
    onUnmounted(() => clearTimeout(timer));
    const pick = <T>(items: T[]) =>
        items[Math.floor(Math.random() * items.length)];
    useIntervalFn(() => {
        const people = online.value;
        if (
            !live.value ||
            scene.value ||
            props.game ||
            props.room.party ||
            !people.length ||
            motion.value === 'reduce'
        )
            return;
        const actor = pick(people),
            other = people[(people.indexOf(actor) + 1) % people.length];
        const rare = Math.random() < 0.17;
        let kind = pick(
            rare
                ? ['trip', 'swap', 'camera', 'chorus']
                : [
                      'nap',
                      'sit',
                      'stretch',
                      'chase',
                      'prank',
                      'fidget',
                      'dance',
                  ],
        );
        if (
            kind === 'swap' &&
            ![...actor.accessories, ...other.accessories].some((a) =>
                heads.has(a),
            )
        )
            kind = 'camera';
        if (kind === 'fidget' && !actor.accessories.length) kind = 'stretch';
        const duo = ['swap', 'chase', 'prank'].includes(kind);
        if (duo && actor === other) kind = 'dance';
        play({
            kind,
            actor: actor.id,
            target: duo && actor !== other ? other.id : undefined,
        });
    }, 12000);
    function presenter(cue: Act) {
        if (
            !live.value ||
            scene.value ||
            !online.value.length ||
            (props.game && props.game.phase !== 'results')
        )
            return;
        const actor =
            online.value.find((p) => p.id === cue.player) ?? pick(online.value);
        play({
            kind:
                cue.act === 'nap'
                    ? 'nap'
                    : Math.random() < 0.1
                      ? 'mimic'
                      : 'salute',
            actor: actor.id,
        });
    }
    function role(id: number) {
        const s = scene.value;
        if (!s) return;
        if (['start', 'chorus', 'finale', 'confused'].includes(s.kind))
            return s.kind;
        if (s.actor === id) return s.kind;
        if (s.target === id) {
            if (s.kind === 'block') return 'block';
            if (
                ['five', 'link', 'buddies', 'swap', 'duel', 'chase'].includes(
                    s.kind,
                )
            )
                return s.kind;
            return ['attack', 'overtake', 'prank'].includes(s.kind)
                ? 'shock'
                : 'receive';
        }
        if (['welcome', 'streak', 'comeback', 'overtake'].includes(s.kind))
            return s.kind === 'streak' && id % 2 ? 'envy' : 'watch';
    }
    function member(p: Player) {
        const g = props.game,
            id = p.id,
            s = scene.value;
        if (!live.value || p.status !== 'connected') return {};
        const act = role(id);
        const trait = props.room.memories?.personalities?.[id];
        const other = s?.actor === id ? s.target : s?.actor;
        const peer = online.value.find(
            (a) => a.id === (act ? other : director.rival(id)),
        );
        const facing = peer
            ? Math.sign(online.value.indexOf(peer) - online.value.indexOf(p))
            : g?.type === 'tribunal' && g.round.speakerId
              ? Math.sign(
                    online.value.findIndex((a) => a.id === g.round.speakerId) -
                        online.value.indexOf(p),
                )
              : 0;
        let gear = p.accessories;
        if (act === 'swap' && peer)
            gear = [
                ...peer.accessories.filter((a) => heads.has(a)),
                ...gear.filter((a) => !heads.has(a)),
            ].slice(0, 2);
        const costume =
            g?.type === 'drawing'
                ? g.round.artistId === id
                    ? 'artist'
                    : undefined
                : g?.type === 'tribunal'
                  ? g.round.speakerId === id
                      ? 'speaker'
                      : 'jury'
                  : g?.type;
        if (costume === 'artist' || costume === 'blind_test')
            gear = gear.filter((a) => !heads.has(a));
        const face =
            act === 'salute' || act === 'ready'
                ? {
                      star: 'proud',
                      shy: 'bashful',
                      joker: 'wink',
                      classic: 'beam',
                  }[trait ?? 'classic']
                : act
                  ? faces[act]
                  : !g || g.phase === 'waiting'
                    ? director.feeling(id)
                    : g.phase === 'reveal'
                      ? undefined
                      : costume === 'bluff'
                        ? 'blush'
                        : undefined;
        return {
            act,
            face,
            gear,
            facing,
            costume,
            blocked: act === 'block' && s?.target === id,
            crown:
                leader.value === id
                    ? 'gold'
                    : act === 'finale' &&
                        leader.value &&
                        props.room.ranking.at(-1)?.id === id &&
                        paper
                      ? 'paper'
                      : undefined,
        };
    }
    return {
        members: computed(
            () => new Map(props.room.players.map((p) => [p.id, member(p)])),
        ),
        scene,
        presenter,
    };
}
