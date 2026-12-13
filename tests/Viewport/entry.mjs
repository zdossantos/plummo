import { showPocket } from '../../resources/js/lib/bonuses';
import RoomWaiting from '../../resources/js/components/RoomWaiting.vue';
import PlummoAvatar from '../../resources/js/components/PlummoAvatar.vue';
import { Star } from '@lucide/vue';
import { createApp, ref, h } from 'vue';
import { Button } from '../../resources/js/components/ui/button';
import GameSetup from '../../resources/js/components/GameSetup.vue';
import GameReadiness from '../../resources/js/components/GameReadiness.vue';
import GameRules from '../../resources/js/components/GameRules.vue';
import GamePlay from '../../resources/js/components/GamePlay.vue';
import BonusLaunch from '../../resources/js/components/BonusLaunch.vue';
import BonusPocket from '../../resources/js/components/BonusPocket.vue';
import GameControls from '../../resources/js/components/GameControls.vue';
import ViewportShell from '../../resources/js/components/ViewportShell.vue';
import '../../resources/css/app.css';
window.mountLayout = (game, phone = true) => {
    const app = createApp({
        setup() {
            const current = ref(game);
            window.updateGame = (g) => (current.value = g);
            const now = ref(100);
            window.setServerNow = (value) => (now.value = value);
            return () =>
                h(
                    ViewportShell,
                    {
                        class: phone
                            ? 'mobile-controller controller-active'
                            : 'display-screen',
                        displayOnly: !phone,
                    },
                    {
                        default: () => [
                            h('div', { class: 'phone-scene' }, [
                                h('div', { class: 'controller-dock' }, [
                                    phone
                                        ? h('div', { class: 'phone-status' }, [
                                              h(
                                                  'span',
                                                  { class: 'text-summary' },
                                                  'Camille · 1020 Points',
                                              ),
                                              h(
                                                  'b',
                                                  { class: 'text-primary' },
                                                  'MUSY36',
                                              ),
                                              h(
                                                  GameControls,
                                                  {
                                                      compact: true,
                                                      modelValue: 'play',
                                                      session: false,
                                                      chat: true,
                                                  },
                                                  {
                                                      default: () =>
                                                          h(GameRules, {
                                                              type: current
                                                                  .value.type,
                                                          }),
                                                  },
                                              ),
                                          ])
                                        : null,
                                    phone && showPocket(current.value)
                                        ? h(
                                              'div',
                                              { class: 'controller-inventory' },
                                              [
                                                  h(BonusPocket, {
                                                      onLaunch: (id) =>
                                                          (window.lastLaunch =
                                                              id),
                                                      bonuses:
                                                          current.value.bonuses,
                                                      connected: true,
                                                  }),
                                              ],
                                          )
                                        : null,
                                ]),
                                h('div', { class: 'phone-scene' }, [
                                    h(GamePlay, {
                                        game: current.value,
                                        room: {
                                            ranking: [
                                                {
                                                    id: 1,
                                                    name: 'Camille',
                                                    color: 'violet',
                                                    accessories: [],
                                                },
                                                {
                                                    id: 2,
                                                    name: 'Alex',
                                                    color: 'vert',
                                                    accessories: [],
                                                },
                                            ],
                                            players: [
                                                ...Array.from(
                                                    { length: 6 },
                                                    (_, i) => ({
                                                        id: i + 3,
                                                        name:
                                                            'Alexandre Plummo ' +
                                                            i,
                                                        color: 'violet',
                                                        accessories: [],
                                                    }),
                                                ),
                                                {
                                                    id: 1,
                                                    name: 'Camille',
                                                    color: 'violet',
                                                    accessories: [],
                                                },
                                                {
                                                    id: 2,
                                                    name: 'Alex',
                                                    color: 'vert',
                                                    accessories: [],
                                                },
                                            ],
                                        },
                                        phone,
                                        chief: phone,
                                        connected: true,
                                        seconds: 45,
                                        serverNow: now.value,
                                        sendDrawing: async () => true,
                                        sendBluff: async (action, values) => {
                                            if (window.bluffSlow)
                                                await new Promise((resolve) =>
                                                    setTimeout(resolve, 700),
                                                );
                                            window.lastBluffAction = {
                                                action,
                                                values,
                                            };
                                            return true;
                                        },
                                        sendPhrase: async () => true,
                                    }),
                                ]),
                            ]),
                        ],
                        footer: () =>
                            phone
                                ? h('div', { class: 'phone-bonus-footer' }, [
                                      h(PlummoAvatar, {
                                          class: 'phone-game-plummo',
                                      }),
                                      h(
                                          'span',
                                          { class: 'controller-name' },
                                          'Camille',
                                      ),
                                      h('div', { class: 'phone-feedback' }, [
                                          phone
                                              ? h(BonusLaunch, {
                                                    game: current.value,
                                                    room: {
                                                        players: [
                                                            {
                                                                id: 1,
                                                                name: 'Camille',
                                                                color: 'violet',
                                                            },
                                                            {
                                                                id: 2,
                                                                name: 'Alex',
                                                                color: 'green',
                                                            },
                                                        ],
                                                    },
                                                    serverNow: now.value,
                                                    connected: true,
                                                    closed: false,
                                                    playerId: 1,
                                                })
                                              : null,
                                      ]),
                                      h(
                                          'strong',
                                          { class: 'controller-score' },
                                          [h(Star, { size: 22 }), '1020'],
                                      ),
                                  ])
                                : null,
                    },
                );
        },
    });
    app.mount('#app');
    window.unmountLayout = () => app.unmount();
};

window.mountPreparation = (type, chief = true, failed = false) => {
    const setup = {
        ...(type === 'connection' ? { variant: 'mixed' } : {}),
        type,
        packs: [1],
        trials: ['memory', 'hide', 'count', 'cups', 'author'],
        rounds: [
            'drawing',
            'phrase',
            'tribunal',
            'affinity',
            'confession',
        ].includes(type)
            ? 1
            : type === 'chain'
              ? 4
              : 5,
        duration: 30,
    };
    const players = Array.from({ length: 8 }, (_, i) => ({
        id: i + 1,
        name: 'Alexandre Plummo ' + i,
        status: 'connected',
        ready: i < 6,
    }));
    const app = createApp({
        setup() {
            return () =>
                h(
                    ViewportShell,
                    {
                        class: 'mobile-controller controller-active controller-lobby',
                    },
                    {
                        footer: () =>
                            h('div', { class: 'phone-bonus-footer' }, [
                                h(PlummoAvatar, { class: 'phone-game-plummo' }),
                                h(
                                    'span',
                                    { class: 'controller-name' },
                                    'Camille',
                                ),
                                h('strong', { class: 'controller-score' }, [
                                    h(Star),
                                    '1020',
                                ]),
                            ]),
                        default: () =>
                            h('div', { class: 'phone-scene' }, [
                                h(
                                    'div',
                                    { class: 'lobby-signal' },
                                    window.translations.rooms.lobby_label +
                                        ' · A B C D E F',
                                ),
                                h(GameControls, {
                                    modelValue: 'play',
                                    session: chief,
                                    compact: true,
                                    chat: true,
                                }),
                                chief
                                    ? h(
                                          GameSetup,
                                          {
                                              code: 'ABCDEF',
                                              busy: false,
                                              canStart: false,
                                              initialSetup: setup,
                                              playerCount: 8,
                                              audioReady: true,
                                          },
                                          {
                                              readiness: () => [
                                                  h(GameReadiness, {
                                                      players,
                                                      chiefId: 1,
                                                      me: players[0],
                                                      disabled: false,
                                                  }),
                                                  failed
                                                      ? h(
                                                            Button,
                                                            {
                                                                variant:
                                                                    'outline',
                                                                type: 'button',
                                                                'data-setup-retry':
                                                                    '',
                                                            },
                                                            () =>
                                                                window
                                                                    .translations
                                                                    .interface
                                                                    .retry,
                                                        )
                                                      : null,
                                              ],
                                          },
                                      )
                                    : h(RoomWaiting, {
                                          room: {
                                              players,
                                              chiefId: 1,
                                              gameSetup: setup,
                                          },
                                          me: players[7],
                                          game: null,
                                          busy: false,
                                          chief: false,
                                          connected: true,
                                          changed: false,
                                      }),
                            ]),
                    },
                );
        },
    });
    app.mount('#app');
    window.unmountLayout = () => app.unmount();
};
import Screen from '../../resources/js/pages/rooms/Screen.vue';
window.mountScreen = (room) =>
    createApp(Screen, {
        room,
        game: null,
        serverTime: 100,
        joinUrl: 'https://offline.local/join',
        manualUrl: 'plummo.fr/join',
    }).mount('#screen');
