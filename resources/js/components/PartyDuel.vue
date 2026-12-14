<script setup lang="ts">
import { computed, inject } from 'vue';
import { Hand, Swords, Timer, Trophy } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { useTranslations } from '@/composables/useTranslations';
import { postParty } from '@/lib/party';
import type { DuelState, Player } from '@/types/rooms';

const props = defineProps<{
    duel: DuelState;
    stars?: Record<number, number>;
    players: Player[];
    me?: Player;
    busy?: boolean;
    now: number;
    seconds: number;
}>();
const post = inject(postParty, undefined);
const { t } = useTranslations('extras');
const rooms = useTranslations('rooms');
const fighters = computed(() =>
    props.duel.pair.flatMap((id) => props.players.filter((p) => p.id === id)),
);
const fighting = computed(
    () => props.me && props.duel.pair.includes(props.me.id),
);
const go = computed(() => props.duel.go && props.now >= props.duel.go);
const feint = computed(
    () =>
        props.duel.kind === 'focus' &&
        props.duel.go &&
        props.now >= props.duel.go - 2 &&
        props.now < props.duel.go - 1,
);
const result = computed(() =>
    fighters.value
        .filter((p) => props.duel.winners?.includes(p.id))
        .map((p) => p.name)
        .join(' · '),
);
function score(id: number) {
    return props.stars?.[id] ?? 0;
}
const matchPoint = computed(() =>
    fighters.value.some((player) => score(player.id) === 1),
);
const verdict = computed(() => {
    const winner = fighters.value.find(
        (player) => player.id === props.duel.champion,
    );
    return winner ? t('duel.champion', { name: winner.name }) : t('duel.draw');
});
const send = (pick: number) =>
    post?.('duel', { stage: props.duel.stage, round: props.duel.round, pick });
</script>

<template>
    <div
        class="arena"
        :class="{ wall: !me }"
        data-testid="duel"
        :data-stage="duel.stage"
    >
        <header>
            <Swords />{{ t('duel.' + duel.kind)
            }}<span><Timer />{{ seconds }}</span>
        </header>
        <template
            v-if="
                fighting &&
                duel.stage === 'play' &&
                duel.go &&
                duel.mine === null
            "
        >
            <h1>{{ rooms.t('duel_prompt') }}</h1>
            <Button
                class="buzz"
                :class="{ go }"
                aria-live="polite"
                :disabled="busy || !seconds"
                data-duel-choice="0"
                @click="send(0)"
                ><Hand />{{
                    t(go ? 'duel.go' : feint ? 'duel.fake' : 'duel.wait')
                }}</Button
            >
            <p>{{ rooms.t('duel_warning') }}</p>
        </template>
        <template v-else>
            <p>
                {{
                    duel.round
                        ? t('duel.round', { round: duel.round })
                        : t('duel.' + duel.reason)
                }}
            </p>
            <div class="faceoff" :class="{ crowd: fighters.length > 2 }">
                <figure
                    v-for="(player, i) in fighters"
                    :key="player.id"
                    :class="{ won: duel.winners?.includes(player.id) }"
                >
                    <PlummoAvatar
                        :label="player.name"
                        :color="player.color"
                        :accessories="player.accessories"
                        :motion="
                            duel.winners?.includes(player.id)
                                ? 'podium'
                                : 'idle'
                        "
                        :motion-key="duel.stage"
                    />
                    <figcaption>{{ player.name }}</figcaption>
                    <span
                        v-if="duel.round"
                        class="stars"
                        role="img"
                        :aria-label="
                            t('duel.starCount', { count: score(player.id) })
                        "
                        >{{
                            '★'.repeat(score(player.id)) +
                            '☆'.repeat(2 - score(player.id))
                        }}</span
                    >
                    <strong v-if="i === 0">{{
                        t(duel.twist === 'fusion' ? 'duel.plus' : 'duel.vs')
                    }}</strong>
                </figure>
            </div>
            <p v-if="!duel.finished" class="twist">
                {{
                    duel.round
                        ? t(
                              duel.round === 3
                                  ? 'duel.lastRound'
                                  : matchPoint
                                    ? 'duel.matchPoint'
                                    : 'duel.goal',
                          )
                        : t('duel.' + duel.twist)
                }}
            </p>
            <div class="prompt" aria-live="polite">
                <template v-if="duel.stage === 'result'">
                    <b
                        data-testid="duel-result"
                        :class="{ twist: duel.finished }"
                    >
                        <template v-if="duel.finished"
                            ><span data-testid="series-result">{{
                                verdict
                            }}</span></template
                        >
                        <template v-else
                            ><Trophy v-if="result" />{{
                                result || t('duel.none')
                            }}</template
                        >
                    </b>
                    <p v-if="!me && duel.solution !== undefined && !duel.go">
                        {{
                            t('duel.correct', {
                                answer: duel.options?.[duel.solution] ?? '',
                            })
                        }}
                    </p>
                    <p v-if="!me && duel.sequence">
                        {{ duel.sequence.join(' · ') }}
                    </p>
                </template>
                <template
                    v-else-if="duel.kind === 'bluff' && me?.id === duel.pair[0]"
                >
                    <b>{{
                        t('duel.lie', { side: (duel.solution ?? 0) + 1 })
                    }}</b>
                </template>
                <template v-else-if="duel.stage === 'predict'">
                    <b v-if="!me && duel.sequence">{{
                        duel.sequence.join(' · ')
                    }}</b>
                    <p v-if="me && duel.eligible && !fighting">
                        {{ t(duel.agentRole ? 'duel.secret' : 'duel.bet') }}
                    </p>
                    <p v-else>{{ t('duel.rules.' + duel.kind) }}</p>
                </template>
                <template v-else>
                    <b v-if="duel.go" :class="{ go }">{{
                        t(go ? 'duel.go' : feint ? 'duel.fake' : 'duel.wait')
                    }}</b>
                    <b v-else-if="me">{{ rooms.t('mini_watch_screen') }}</b>
                    <b v-else-if="duel.kind === 'math'">{{ duel.prompt }}</b>
                    <b v-else-if="duel.kind === 'memory'">{{
                        t('duel.position', { number: duel.prompt ?? '' })
                    }}</b>
                    <b v-else>{{ t('duel.rules.' + duel.kind) }}</b>
                </template>
            </div>
            <template v-if="me && duel.eligible && duel.stage !== 'result'">
                <b v-if="duel.mine !== null" data-testid="duel-saved">{{
                    t('duel.saved')
                }}</b>
                <div
                    v-else-if="!fighting && duel.stage === 'predict'"
                    class="choices"
                >
                    <Button
                        v-for="player in fighters"
                        :key="player.id"
                        :disabled="busy || !seconds"
                        :data-rival="player.id"
                        @click="send(player.id)"
                        >{{ player.name }}</Button
                    >
                    <Button
                        v-if="duel.twist === 'bank'"
                        variant="outline"
                        :disabled="busy || !seconds"
                        @click="send(0)"
                        >{{ t('duel.safe') }}</Button
                    >
                </div>
            </template>
            <div
                v-if="
                    duel.stage === 'play' &&
                    (duel.kind !== 'bluff' || me?.id !== duel.pair[0])
                "
                class="choices"
            >
                <template v-for="(label, i) in duel.options" :key="i">
                    <Button
                        v-if="fighting && duel.mine === null"
                        :disabled="busy || !seconds"
                        :data-duel-choice="i"
                        @click="send(i)"
                        >{{ duel.go ? t('duel.tap') : i + 1 }}</Button
                    >
                    <span v-else-if="!me && !duel.go"
                        >{{ i + 1 }} · {{ label }}</span
                    >
                </template>
            </div>
        </template>
    </div>
</template>

<style scoped>
.arena:has(.buzz) {
    background: none;
    border: none;
    box-shadow: none;
    font:
        500 17px/1.1 Fredoka,
        sans-serif;
}
.arena:has(.buzz) h1 {
    font-size: clamp(22px, 4dvh, 30px);
}
.arena .buzz {
    display: flex;
    flex-direction: column;
    background: #ff92ba;
    border-radius: 50%;
    aspect-ratio: 1;
    width: min(78%, 36dvh);
    height: auto;
    flex: none;
    margin: 12px auto;
    font:
        600 30px/1.1 Fredoka,
        sans-serif;
    color: #221333;
    border: 3px solid #221333;
    box-shadow:
        inset 0 -8px #22133325,
        0 6px #221333;
}
.arena .buzz svg {
    height: min(7dvh, 50px);
    width: min(7dvh, 50px);
}
.arena .buzz.go {
    background: #80e7c4;
}
.arena {
    isolation: isolate;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    margin: auto;
    padding: 0.7em;
    gap: 0.55em;
    min-height: 0;
    overflow: auto;
    overflow-wrap: anywhere;
    text-align: center;
    line-height: 1.15;
    background:
        radial-gradient(
            ellipse at 16% 34%,
            color-mix(in srgb, var(--pink) 24%, transparent),
            transparent 58%
        ),
        radial-gradient(
            ellipse at 84% 34%,
            color-mix(in srgb, var(--purple) 32%, transparent),
            transparent 58%
        ),
        var(--card);
    border-radius: 1.5em;
}
.wall:not(:has(.crowd)) {
    width: min(78%, 110dvh);
    border: 0.3dvh solid #ffffff36;
    box-shadow: 0 0.7dvh var(--edge);
}
.wall .faceoff:not(.crowd) figure {
    width: 33%;
}
.wall .faceoff:not(.crowd) strong {
    background: var(--primary);
    color: var(--ink);
    border-radius: 50%;
    line-height: 3em;
    transform: rotate(-8deg);
}
.wall {
    font-size: clamp(16px, min(2vw, 3dvh), 36px);
}
header,
header span,
.prompt b {
    display: flex;
    align-items: center;
    gap: 0.3em;
    justify-content: center;
}
header,
.prompt b {
    font:
        700 1.4em/1.1 Fredoka,
        sans-serif;
}
header span {
    font-variant-numeric: tabular-nums;
    margin-left: 0.5em;
}
header svg,
.prompt svg {
    width: 1em;
    height: 1em;
    flex: none;
}
.faceoff {
    display: flex;
    justify-content: center;
    width: 100%;
    gap: 3em;
}
figure {
    position: relative;
    min-width: 0;
    width: 38%;
    font-weight: 700;
}
figure svg {
    height: min(14dvh, 6em);
    max-width: 100%;
    margin: auto;
}
.wall figure svg {
    height: min(20dvh, 10em);
}
figure strong {
    position: absolute;
    left: 100%;
    width: 3em;
    top: 40%;
    font-weight: 900;
    color: var(--primary);
}
figcaption {
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
    padding: 0.25em;
}
.stars {
    color: var(--primary);
    font-size: 1.35em;
    letter-spacing: 0.1em;
    line-height: 1;
}
.won figcaption,
.go {
    background: var(--mint);
    color: var(--ink);
    border-radius: 1em;
}
.crowd {
    gap: 0.25em;
    flex-wrap: wrap;
}
.crowd figure {
    width: 22%;
}
.crowd figure:first-child {
    margin-right: 2.55em;
}
.crowd figure svg {
    height: min(8dvh, 4em);
}
.crowd figcaption {
    font-size: 0.8em;
}
.twist {
    color: var(--ink);
    background: var(--primary);
    padding: 0.4em 0.8em;
    border-radius: 0.9em;
    font-weight: 700;
}
.prompt {
    display: grid;
    gap: 0.3em;
}
.go {
    padding: 0.1em 1em;
}
.choices {
    display: flex;
    gap: 0.5em;
    flex-wrap: wrap;
    justify-content: center;
    width: 100%;
}
.choices button,
.choices span {
    font-weight: bold;
    font-size: 1.15em;
    flex: 1 1 43%;
    max-width: 100%;
    min-height: 48px;
    height: auto;
    white-space: normal;
}
.choices span {
    min-height: 0;
    flex: 0 1 auto;
    padding: 0.25em 0.6em;
    border: 2px solid currentColor;
    border-radius: 0.8em;
}
@media (prefers-reduced-motion: no-preference) {
    .wall figure:first-child {
        animation: left-in 0.42s ease-out;
    }
    .wall figure:not(:first-child) {
        animation: right-in 0.42s ease-out;
    }
    .wall figure.won {
        animation: win 0.65s ease-out;
    }
    @keyframes left-in {
        from {
            transform: translateX(-20%) scale(0.8);
            opacity: 0;
        }
    }
    @keyframes right-in {
        from {
            transform: translateX(20%) scale(0.8);
            opacity: 0;
        }
    }
    @keyframes win {
        50% {
            transform: translateY(-5%) scale(1.05);
        }
    }
}
</style>
