<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PartyService
{
    public function __construct(private PartyProgram $program, private GameEngine $engine) {}

    /** @return array<int,int> */
    private function scores(Room $room): array
    {
        return $room->players()->get()->filter(fn (RoomPlayer $p) => $p->connected())->pluck('score', 'id')->all();
    }

    /** @param array<string,mixed> $data */
    public function action(Room $room, RoomPlayer $player, string $action, array $data): void
    {
        $p = $room->party;
        $id = $player->id;
        if (! in_array($action, ['ready', 'volunteer', 'reveal', 'mission_vote'], true)) {
            app(RoomService::class)->requireChief($room, $player);
        }
        if (in_array($action, ['replay', 'spin'], true)) {
            $this->free($room, $action, (int) ($data['game_id'] ?? 0));

            return;
        }
        if ($action === 'prepare') {
            abort_if($p !== null || $this->engine->active($room) !== null, 409);
            $mode = $data['mode'] ?? 'express';
            $n = count($this->scores($room));
            if ($n < ($mode === 'coop' ? 2 : 3)) {
                throw ValidationException::withMessages(['players' => __('party_errors.players')]);
            }
            if ($room->point_target !== null && ! ($data['suspend_target'] ?? false)) {
                throw ValidationException::withMessages(['target' => __('party_errors.target')]);
            }
            if (isset($data['format'])) {
                $plan = ['format' => $data['format'], 'mood' => $data['mood']]
                    + $this->program->lineup($room, $n, $data['format'], $data['mood']);
            } else {
                $list = $this->program->available($room, $n, $this->program->preset('quiz')) ? ['quiz'] : [];
                if ($mode === 'express') {
                    if (! $this->program->available($room, $n, $this->program->preset('social'))) {
                        throw ValidationException::withMessages(['packs' => __('party_errors.social')]);
                    }
                    $list = [$list[0] ?? 'mini_games', 'social'];
                }
                $list[] = 'mini_games';
                $plan = ['program' => $list];
            }
            $this->engine->control($room, 'lobby');
            app(PartyMemories::class)->forget($room);
            app(GameSetup::class)->reset($room);
            $room->update(['party' => ['id' => (string) Str::uuid(), 'mode' => $mode, 'phase' => 'ready', ...$plan, 'step' => 0, 'ready' => [], 'game_ids' => [], 'missions' => (bool) ($data['missions'] ?? false), 'finale' => $mode === 'express' && ($data['finale'] ?? false), 'target' => $room->point_target, 'baseline' => []]]);

            return;
        }
        abort_unless($p !== null && ($data['id'] ?? null) === $p['id'], 409);
        if ($action === 'rematch') {
            abort_unless($p['phase'] === 'awards' && ($data['game_id'] ?? null) === end($p['game_ids']), 409);
            $current = $this->scores($room);
            $encore = ! array_diff_key($p['baseline'], $current)
                && ! array_diff_key($current, $p['baseline']);
            $this->close($room);
            $this->action($room, $player, 'prepare', [...array_intersect_key($p, ['format' => true, 'mood' => true]), 'mode' => $p['mode'], 'finale' => $p['finale'], 'missions' => $p['missions'], 'suspend_target' => true]);
            if ($encore) {
                $room->update(['party' => [...$room->party, 'encore' => true]]);
            }

            return;
        }
        if ($action === 'cancel') {
            abort_if($p['phase'] === 'playing', 409);
            $this->close($room);

            return;
        }
        if ($p['mode'] === 'free') {
            abort_unless($action === 'accept', 409);
            $this->configure($room, $this->program->preset($p['choice']));

            return;
        }
        switch ($action) {
            case 'ready':
                abort_unless(in_array($p['phase'], ['ready', 'waiting'], true), 409);
                $p['ready'] = array_values(array_unique([...$p['ready'], $id]));
                break;
            case 'start':
            case 'retry':
                abort_unless($p['phase'] === ($action === 'start' ? 'ready' : 'waiting'), 409);
                $this->launch($room, $p, true);

                return;
            case 'next':
                abort_unless($p['phase'] === 'break' && ($data['game_id'] ?? null) === end($p['game_ids']), 409);
                $p['deadline'] = 0;
                break;
            case 'volunteer':
            case 'reveal':
            case 'mission_vote':
                (new PartyMissions)->action($p, $player, $action, $data, $room->players()->get());
                break;
            default:
                abort(422);
        }
        $room->update(['party' => $p]);
    }

    private function free(Room $room, string $action, int $gameId): void
    {
        $last = Game::whereRoomId($room->id)->latest('id')->firstOrFail();
        abort_unless($last->id === $gameId && $last->status === 'finished', 409);
        if ($room->party !== null) {
            abort_unless($action === 'spin' && $room->party['mode'] === 'free', 409);

            return;
        }
        if ($room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target) {
            throw ValidationException::withMessages(['target' => __('rooms.target_reached')]);
        }
        if ($action === 'replay') {
            $this->configure($room, GameSetup::normalize($last->settings));

            return;
        }
        $options = $this->program->options($room, count($this->scores($room)), $last->type);
        if (! $options) {
            throw ValidationException::withMessages(['packs' => __('rooms.contents_exhausted')]);
        }
        $p = ['id' => (string) Str::uuid(), 'mode' => 'free', 'phase' => 'wheel', 'options' => $options, 'choice' => $options[array_rand($options)], 'deadline' => $this->engine->time() + (count($options) > 1 ? 3 : 0)];
        $room->update(['party' => $p]);
    }

    /** @param array<string,mixed> $settings */
    private function configure(Room $room, array $settings): void
    {
        if (! $this->program->available($room, count($this->scores($room)), $settings)) {
            throw ValidationException::withMessages(['packs' => __('party_errors.unavailable')]);
        }
        $this->close($room);
        app(GameSetup::class)->reset($room);
        $room->update(['game_setup' => $settings]);
    }

    private function close(Room $room): void
    {
        if (in_array($room->party['mode'] ?? null, ['express', 'coop'], true)) {
            app(PartyMemories::class)->forget($room);
        }
        $this->engine->control($room, 'lobby');
        $room->update(['point_target' => $room->party['target'] ?? $room->point_target, 'party' => null]);
    }

    /** @param array<string,mixed> $p */
    private function launch(Room $room, array $p, bool $manual): void
    {
        $scores = $this->scores($room);
        $chief = app(RoomService::class)->chiefId($room);
        $settings = $this->program->preset($p['program'][$p['step']], $p['choice'] ?? $p['trials'][$p['step']] ?? null);
        if (count($scores) < ($p['mode'] === 'coop' ? 2 : 3) || array_diff(array_keys($scores), $p['ready'], [$chief]) || ! $this->program->available($room, count($scores), $settings)) {
            abort_if($manual, 409);
            $room->update(['party' => [...$p, 'phase' => 'waiting', 'deadline' => null]]);

            return;
        }
        $p['ready'] = array_keys($scores);
        $p['baseline'] += $scores;
        app(PartyExtras::class)->start($p, $scores);
        if ($p['finale'] && $p['step'] === count($p['program']) - 1) {
            foreach ($scores as $id => $score) {
                $scores[$id] = $score - $p['baseline'][$id];
            }
            foreach ($scores as $id => $score) {
                $p['race'][$id] = max(0, 2 - count(array_filter($scores, fn ($v) => $v > $score)));
            }
        }
        $room->update(['point_target' => null]);
        $this->engine->control($room, 'lobby');
        $game = $this->engine->start($room, $settings, true);
        $p['game_ids'][] = $game->id;
        $room->update(['party' => [...$p, 'phase' => 'playing', 'deadline' => null]]);
    }

    /** Called once on the server when a quiz or visual round is scored.
     * @param array<string,mixed> $round */
    public function scored(Room $room, Game $game, array $round): void
    {
        $p = $room->party;
        if (($p['phase'] ?? null) !== 'playing' || end($p['game_ids']) !== $game->id) {
            return;
        }
        if ($p['mode'] === 'coop') {
            $p['attempts'] = ($p['attempts'] ?? 0) + count($round['participants']);
            $p['wins'] = ($p['wins'] ?? 0) + count($round['awards']);
        } elseif (isset($p['race'])) {
            foreach (array_keys($round['awards']) as $id) {
                $p['race'][$id] = ($p['race'][$id] ?? 0) + 2;
            }
        } else {
            return;
        }
        $room->update(['party' => $p]);
    }

    /** @param array<string,mixed>|null $game */
    public function advance(Room $room, ?array $game): bool
    {
        $p = $room->party;
        if (! $p || $p['mode'] === 'free') {
            return false;
        }
        $now = $this->engine->time();
        if ($p['phase'] === 'playing') {
            if (! $game) {
                $this->close($room);

                return false;
            }
            if ($game['phase'] === 'results') {
                $p['phase'] = count($p['program']) === $p['step'] + 1 ? 'awards' : 'break';
                if ($p['phase'] === 'break') {
                    $p['cueSeed'] ??= (string) Str::uuid();
                }
                if (isset($p['format'])) {
                    app(PartyExtras::class)->finish($p, $this->scores($room));
                }
                $seconds = match ($p['event'] ?? null) {
                    'oracle' => 15,
                    null => 6,
                    default => 10,
                };
                $p['deadline'] = $p['phase'] === 'break' ? $now + $seconds : null;
                $room->update(['party' => $p]);
            }
        } elseif (in_array($p['phase'], ['break', 'wheel'], true) && $p['deadline'] <= $now && $room->screen_seen_at?->addSeconds(15)->gt(now())) {
            if ($p['phase'] === 'break') {
                $p['step']++;
                if ($p['mode'] === 'express' && $p['step'] === count($p['program']) - 1) {
                    $visuals = array_diff(PartyProgram::VISUAL, [$p['trials'][$p['step'] - 1] ?? null]);
                    $options = array_map(fn ($key) => $visuals[$key], array_rand($visuals, 2));
                    $room->update(['party' => [
                        ...$p, 'phase' => 'wheel', 'deadline' => $now + 5,
                        'options' => $options, 'choice' => $options[array_rand($options)],
                    ]]);

                    return false;
                }
            }
            $this->launch($room, $p, false);

            return true;
        }

        return false;
    }

    /** @param iterable<RoomPlayer> $players
     * @return array<string,mixed>|null */
    public function view(Room $room, ?RoomPlayer $me, iterable $players, bool $screen = false): ?array
    {
        $p = $room->party;
        if (! $p) {
            return null;
        }
        $scores = $connected = [];
        foreach ($players as $player) {
            $id = $player->id;
            if (isset($p['baseline'][$id])) {
                $scores[$id] = $player->score - $p['baseline'][$id];
            }
            if ($player->connected()) {
                $connected[$id] = true;
            }
        }
        (new PartyMissions)->project($p, $me, $players, $screen);
        if ($p['phase'] === 'break' && isset($p['cueSeed'])) {
            $playersInGame = array_keys(array_intersect_key($connected, $p['baseline']));
            $p['interlude'] = (new PartyInterlude)->cue($p['cueSeed'], $p['step'], $playersInGame, $me?->connected() ? $me->id : null);
        }
        app(PartyExtras::class)->project($p, $me?->connected() ? $me->id : null, array_keys($connected));
        unset($p['cueSeed']);
        if ($p['phase'] === 'awards' && $p['mode'] === 'coop') {
            $p['coopWon'] = ($p['attempts'] ?? 0) > 0 && ($p['wins'] ?? 0) * 5 >= $p['attempts'] * 3;
        }
        unset($p['target'],$p['baseline'],$p['game_ids']);

        return $p + ['options' => [], 'choice' => null, 'deadline' => null, 'step' => 0, 'program' => [], 'race' => [], 'scores' => $scores, 'wins' => 0, 'attempts' => 0, 'missions' => false, 'finale' => false, 'ready' => []];
    }
}
