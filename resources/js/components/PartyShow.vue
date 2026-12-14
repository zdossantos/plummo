<script setup lang="ts">
import { needsSound } from '@/lib/roomEnergy';
import { computed, inject } from 'vue';
import { Check, Crown, Flag, Handshake, PartyPopper, Timer } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import PlummoAvatar from '@/components/PlummoAvatar.vue';
import { podiumDelay } from '@/lib/studio';
import PartyDuel from '@/components/PartyDuel.vue';
import PartyExtras from '@/components/PartyExtras.vue';
import PartyEncore from '@/components/PartyEncore.vue';
import PartyCeremony from '@/components/PartyCeremony.vue';
import PartyWheel from '@/components/PartyWheel.vue';
import { useTranslations } from '@/composables/useTranslations';
import { partyStandings, postParty } from '@/lib/party';
import type { PartyState, RoomState, Player } from '@/types/rooms';
const props = defineProps<{
    room: RoomState;
    party: PartyState;
    me?: Player;
    busy?: boolean;
    serverNow: number;
}>();
const post = inject(postParty, undefined);
const { t } = useTranslations('party');
const players = computed(() =>
    props.room.players.filter((p) => p.status === 'connected'),
);
const { t: extras } = useTranslations('extras');
const direct = computed(() => props.party.mode === 'duel');
const rival = computed(() =>
    players.value.find((p) => p.id === props.party.rivals?.[1]),
);
const accepted = computed(
    () => !!rival.value && props.party.ready.includes(rival.value.id),
);
const chief = computed(() => props.me?.id === props.room.chiefId);
const pending = computed(() =>
    players.value.filter(
        (p) => p.id !== props.room.chiefId && !props.party.ready.includes(p.id),
    ),
);
const isReady = computed(
    () => props.me && props.party.ready.includes(props.me.id),
);
const race = computed(
    () =>
        props.party.finale &&
        props.party.phase === 'awards' &&
        props.party.mode === 'express',
);
const rows = computed(() =>
    partyStandings(
        props.room.players,
        race.value ? props.party.race : props.party.scores,
    ),
);
const champions = computed(() => rows.value.filter((p) => p.rank === 1));
const countdown = computed(() =>
    Math.max(0, Math.ceil((props.party.deadline ?? 0) - props.serverNow)),
);
const preparing = computed(() =>
    ['ready', 'waiting'].includes(props.party.phase),
);
const missingSound = computed(
    () =>
        preparing.value &&
        needsSound(
            props.party.program,
            props.party.step,
            props.room.audioReady,
        ),
);
const coop = computed(() => props.party.mode === 'coop');
const labels = computed(() =>
    props.party.program.map((game, i) =>
        !props.party.single &&
        !coop.value &&
        i === props.party.program.length - 1
            ? t(props.party.finale ? 'race' : 'wheel')
            : t('games.' + (props.party.trials?.[i] ?? game)),
    ),
);
const shared = computed(() =>
    props.party.reveals
        .map((r) => ({
            ...r,
            name: props.room.players.find((p) => p.id === r.player)?.name,
        }))
        .filter((r) => r.name),
);
const minimum = computed(() => (coop.value ? 2 : 3));
const title = computed(() => {
    if (props.party.phase === 'waiting') return t('waiting');
    if (preparing.value && props.party.format && props.party.mood)
        return (
            t('formats.' + props.party.format) +
            ' · ' +
            t('moods.' + props.party.mood)
        );
    if (preparing.value) return t(coop.value ? 'coop' : 'title');
    if (props.party.phase === 'break')
        return t('next_game', {
            game: labels.value[props.party.step + 1] ?? t('awards'),
        });
    if (coop.value) return t(props.party.coopWon ? 'won' : 'try_again');
    return t(race.value ? 'finish' : 'awards');
});
</script>
<template>
    <section
        class="party-show"
        :data-phase="party.phase"
        :class="{ tv: !me }"
        data-testid="party-show"
    >
        <PartyWheel
            v-if="party.phase === 'wheel'"
            :key="party.id"
            :party="party"
            :server-now="serverNow"
        >
            <template v-if="chief && party.mode === 'free'">
                <Button
                    v-if="party.choice"
                    data-testid="party-accept"
                    :disabled="busy"
                    @click="post?.('accept')"
                    >{{ t('accept') }}</Button
                >
                <Button
                    variant="outline"
                    :disabled="busy"
                    @click="post?.('cancel')"
                    >{{ t('manual') }}</Button
                >
            </template>
        </PartyWheel>
        <template v-else>
            <PartyDuel
                v-if="party.phase === 'break' && party.duel"
                :duel="party.duel"
                :stars="party.duelStars"
                :players="players"
                :me="me"
                :busy="busy"
                :now="serverNow"
                :seconds="countdown"
            />
            <div
                v-else-if="direct"
                class="party-body"
                data-testid="duel-invitation"
            >
                <div class="intro">
                    <div class="eyebrow">{{ extras('duel.direct') }}</div>
                    <h1>{{ extras('duel.' + party.choice) }}</h1>
                    <strong class="text-xl"
                        >{{
                            players.find((p) => p.id === party.rivals?.[0])
                                ?.name
                        }}
                        {{ extras('duel.vs') }} {{ rival?.name }}</strong
                    >
                    <p>
                        {{
                            extras(
                                party.choice === 'series'
                                    ? 'duel.seriesIntro'
                                    : 'duel.intro',
                            )
                        }}
                    </p>
                    <p role="status">
                        {{
                            accepted
                                ? extras('duel.confirmed')
                                : extras('duel.waitFor', {
                                      name: rival?.name ?? '',
                                  })
                        }}
                    </p>
                </div>
            </div>
            <div v-else class="party-body">
                <div class="intro">
                    <div class="eyebrow">
                        <Handshake v-if="coop" /><Flag
                            v-else-if="race"
                        /><PartyPopper v-else />
                        {{
                            t(
                                preparing
                                    ? 'program'
                                    : party.phase === 'break'
                                      ? 'interlude'
                                      : race
                                        ? 'race'
                                        : 'title',
                            )
                        }}
                    </div>
                    <h1>{{ title }}</h1>
                    <div
                        v-if="
                            !me &&
                            !coop &&
                            party.phase === 'awards' &&
                            champions.length
                        "
                        class="party-champions"
                    >
                        <div>
                            <PlummoAvatar
                                v-for="p in champions"
                                :key="p.id"
                                :label="p.name"
                                :color="p.color"
                                :accessories="p.accessories"
                                mood="win"
                            />
                        </div>
                        <strong v-if="champions.length === 1">{{
                            champions[0].name
                        }}</strong>
                        <b
                            >★
                            {{
                                t(race ? 'steps' : 'points', {
                                    count: champions[0].value,
                                })
                            }}</b
                        >
                    </div>
                    <PartyExtras
                        v-if="
                            party.phase === 'break' || party.phase === 'awards'
                        "
                        :party="party"
                        :me="me"
                        :players="players"
                        :busy="busy"
                    />
                    <template v-if="preparing">
                        <p
                            v-if="party.encore"
                            class="eyebrow"
                            data-testid="encore"
                        >
                            {{ t('encore') }}
                        </p>
                        <p v-if="players.length < minimum">
                            {{ t('minimum', { count: minimum }) }}
                        </p>
                        <p v-else-if="party.phase === 'waiting'">
                            {{ t('waiting_hint') }}
                        </p>
                        <ol
                            class="program"
                            :class="{ long: labels.length > 3 }"
                        >
                            <li v-for="(label, index) in labels" :key="index">
                                <b>{{ index + 1 }}</b
                                >{{ label }}
                            </li>
                        </ol>
                        <p v-if="coop">{{ t('team_rule') }}</p>
                        <p v-else-if="party.finale">{{ t('race_rule') }}</p>
                        <p v-else>{{ t('score_rule') }}</p>
                        <p v-if="party.missions">{{ t('missions_hint') }}</p>
                    </template>
                    <template v-else>
                        <p
                            v-if="party.interlude"
                            class="cue"
                            data-testid="interlude"
                        >
                            <strong>{{ t('optional') }}</strong>
                            {{ t('cues.' + party.interlude) }}
                        </p>
                        <p v-if="party.phase === 'break'" class="counter">
                            <Timer />{{ countdown }}
                        </p>
                        <p v-if="coop">
                            {{
                                t('team_progress', {
                                    won: party.wins,
                                    total: party.attempts,
                                })
                            }}
                        </p>
                        <p v-if="race">{{ t('race_summary') }}</p>
                        <PartyCeremony
                            v-if="party.phase === 'awards' && party.missions"
                            :party="party"
                            :players="players"
                            :me="me"
                            :busy="busy"
                        />
                        <PartyEncore
                            v-if="party.phase === 'awards' && party.poll"
                            :party="party"
                            :poll="party.poll"
                            :room="room"
                            :me="me"
                            :busy="busy"
                        />
                        <details v-if="me && shared.length">
                            <summary>{{ t('shared') }}</summary>
                            <p v-for="row in shared" :key="row.player">
                                <b>{{ row.name }}</b> · {{ row.text }}
                                <strong v-if="row.result">{{
                                    t('vote.' + row.result)
                                }}</strong>
                            </p>
                        </details>
                    </template>
                </div>
                <div v-if="preparing" class="checkin" aria-live="polite">
                    <p
                        v-if="missingSound"
                        role="status"
                        data-testid="party-sound-needed"
                    >
                        {{ t('sound_needed') }}
                    </p>
                    <p>
                        {{
                            t('ready_count', {
                                count: players.length - pending.length,
                                total: players.length,
                            })
                        }}
                    </p>
                    <ul>
                        <li
                            v-for="person in players"
                            :key="person.id"
                            :class="{ confirmed: !pending.includes(person) }"
                        >
                            <PlummoAvatar
                                :label="person.name"
                                :personality="
                                    room.memories?.personalities?.[person.id]
                                "
                                :color="person.color"
                                :accessories="person.accessories"
                            />
                            <span>{{ person.name }}</span>
                            <Crown
                                v-if="person.id === room.chiefId"
                                :aria-label="t('chief')"
                            />
                            <Check
                                v-else-if="party.ready.includes(person.id)"
                                :aria-label="t('ready')"
                            />
                        </li>
                    </ul>
                </div>
                <div v-else-if="coop" class="cooperative">
                    <PlummoAvatar />
                    <div
                        class="meter"
                        role="meter"
                        :aria-label="t('team_rule')"
                        :aria-valuenow="
                            party.attempts
                                ? Math.round(
                                      (party.wins * 100) / party.attempts,
                                  )
                                : 0
                        "
                        aria-valuemin="0"
                        aria-valuemax="100"
                    >
                        <i
                            :style="{
                                width:
                                    (party.attempts
                                        ? (party.wins * 100) / party.attempts
                                        : 0) + '%',
                            }"
                        />
                    </div>
                    <p>{{ t('team_rule') }}</p>
                </div>
                <ol v-else class="standings">
                    <li
                        v-for="row in rows"
                        :key="party.phase + '-' + row.id"
                        :style="{ '--arrival': podiumDelay(row.rank) + 'ms' }"
                        :class="{ first: row.rank === 1 }"
                    >
                        <b>{{ row.rank }}</b>
                        <PlummoAvatar
                            :label="row.name"
                            :personality="
                                room.memories?.personalities?.[row.id]
                            "
                            :mood="
                                party.phase === 'awards' && row.rank === 1
                                    ? 'win'
                                    : 'neutral'
                            "
                            :color="row.color"
                            :accessories="row.accessories"
                        />
                        <span>{{ row.name }}</span>
                        <strong>{{
                            t(race ? 'steps' : 'points', { count: row.value })
                        }}</strong>
                        <small v-if="race">{{
                            t('points', { count: party.scores[row.id] ?? 0 })
                        }}</small>
                    </li>
                </ol>
            </div>
            <div v-if="me" class="controls">
                <template v-if="direct">
                    <Button
                        v-if="chief && preparing"
                        data-testid="duel-start"
                        :disabled="busy || !accepted"
                        @click="post?.('start')"
                        >{{ extras('duel.start') }}</Button
                    >
                    <Button
                        v-else-if="preparing && me.id === rival?.id"
                        data-testid="duel-accept"
                        :disabled="busy || accepted"
                        @click="post?.('ready')"
                        >{{ extras('duel.accept') }}</Button
                    >
                </template>
                <Button
                    v-else-if="chief && preparing"
                    data-testid="party-start"
                    :disabled="
                        busy ||
                        missingSound ||
                        !!pending.length ||
                        players.length < minimum
                    "
                    @click="
                        post?.(party.phase === 'waiting' ? 'retry' : 'start')
                    "
                    >{{
                        t(party.phase === 'waiting' ? 'retry' : 'start')
                    }}</Button
                >
                <Button
                    v-else-if="preparing"
                    data-testid="party-ready"
                    :disabled="busy || isReady"
                    @click="post?.('ready')"
                    >{{ t(isReady ? 'ready' : 'confirm') }}</Button
                >
                <Button
                    v-else-if="chief && party.phase === 'break'"
                    :disabled="busy"
                    @click="post?.('next')"
                    >{{ t('next') }}</Button
                >
                <Button
                    v-else-if="chief && party.phase === 'awards'"
                    data-testid="party-rematch"
                    :disabled="busy"
                    @click="post?.('rematch')"
                    >{{ t('rematch') }}</Button
                >
                <Button
                    v-if="chief"
                    data-testid="party-cancel"
                    variant="outline"
                    :disabled="busy"
                    @click="post?.('cancel')"
                    >{{ t('manual') }}</Button
                >
            </div>
        </template>
    </section>
</template>
<style scoped>
.party-show {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 4px;
    overflow: hidden;
    overscroll-behavior: contain;
}
.party-body {
    display: grid;
    align-items: center;
    gap: 18px;
    width: 100%;
    margin-block: auto;
    overflow-y: auto;
    min-height: 0;
    overflow-wrap: anywhere;
    line-height: 1.28;
}
.intro,
.checkin,
.cooperative {
    display: grid;
    gap: 10px;
}
h1 {
    font-size: clamp(28px, 6vw, 42px);
    line-height: 1.05;
}
.eyebrow,
.counter {
    display: flex;
    align-items: center;
    gap: 0.45em;
    font-weight: 700;
    color: var(--primary);
}
.cue {
    border-inline-start: 4px solid var(--primary);
    padding-inline-start: 0.75em;
    font-size: 1.15em;
}
.cue strong {
    display: block;
    color: var(--primary);
    font-size: 0.85em;
}
.counter {
    font-size: 2em;
}
.eyebrow svg,
.counter svg {
    width: 1.1em;
    height: 1.1em;
}
.program,
.standings,
.checkin ul {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.program li,
.standings li,
.checkin li {
    display: flex;
    align-items: center;
    gap: 0.45em;
    font:
        600 1.1em/1.1 Fredoka,
        sans-serif;
}
.program b,
.standings b {
    flex: none;
    display: grid;
    place-items: center;
    width: 1.65em;
    height: 1.65em;
    background: var(--purple);
    border-radius: 50%;
    color: var(--ink);
}
.program li:nth-child(2) b {
    background: var(--pink);
}
.program li:last-child b {
    background: var(--primary);
}
.checkin ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.checkin p {
    font-weight: bold;
}
.checkin li,
.standings li {
    background: var(--card);
    border-radius: 0.7em;
    padding: 0.35em 0.6em;
    min-width: 0;
}
.checkin li.confirmed {
    background: var(--mint);
    color: var(--ink);
}
.checkin li span,
.standings li span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
}
.checkin svg,
.standings svg {
    flex: none;
    width: 1.7em;
    height: 1.7em;
}
.checkin svg:last-child {
    width: 1.05em;
}
.standings li.first {
    background: var(--primary);
    color: var(--ink);
}
.standings strong,
.standings small {
    white-space: nowrap;
}
.cooperative {
    justify-items: center;
    text-align: center;
}
.cooperative svg {
    height: min(25dvh, 230px);
}
.meter {
    position: relative;
    width: min(100%, 500px);
    background: var(--card);
    border: 3px solid var(--ink);
    height: 1.4em;
    border-radius: 1em;
}
.meter i {
    display: block;
    border-radius: inherit;
    height: 100%;
    background: var(--mint);
}
.meter::after {
    position: absolute;
    content: '';
    top: -25%;
    height: 150%;
    left: 60%;
    width: 4px;
    background: var(--primary);
}
.controls {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    width: 100%;
    gap: 8px;
    justify-content: center;
}
.controls button {
    flex: 1;
}
@media (min-width: 740px) and (min-aspect-ratio: 6/5) {
    .party-body {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
        gap: 4vw;
        width: 94%;
    }
    .tv .party-body {
        font-size: clamp(16px, min(1.7vw, 2.4dvh), 34px);
    }
    .tv h1 {
        font-size: clamp(38px, min(5vw, 7.5dvh), 96px);
    }
    .tv .intro,
    .tv .checkin,
    .tv .program {
        gap: 2dvh;
    }
    .tv .program.long {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1dvh 1vw;
        font-size: 0.85em;
    }
    .tv .checkin li {
        padding-block: 0.75em;
    }
    .tv .standings li {
        font-size: min(1.8vw, 2.6dvh);
    }
}
@media (max-height: 700px) {
    .party-body {
        gap: 8px;
        font-size: 14px;
    }
    .party-body h1 {
        font-size: 24px;
    }
    .intro,
    .program,
    .standings,
    .checkin {
        gap: 4px;
    }
    .standings li,
    .checkin li {
        padding: 0.26em 0.42em;
    }
    .controls [data-slot='button'] {
        --control-padding: 6px;
        font-size: 15px;
    }
    .party-show[data-phase='wheel'] {
        overflow-y: auto;
    }
}

@media (prefers-reduced-motion: no-preference) {
    .tv[data-phase='awards'] .standings li {
        animation: award 0.4s ease-out var(--arrival) backwards;
    }
}
@keyframes award {
    from {
        opacity: 0;
        translate: 0 12%;
    }
}
</style>
