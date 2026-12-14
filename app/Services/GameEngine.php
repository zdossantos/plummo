<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Events\RoomChanged;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

class GameEngine
{
    public function active(Room $room): ?Game
    {
        return Game::where('room_id', $room->id)->where('status', 'active')->first()?->setRelation('room', $room);
    }

    /** @param array<string, mixed> $settings */
    public function start(Room $room, array $settings, bool $scheduled = false): Game
    {
        abort_if($this->active($room) !== null, 409);
        if ($room->targetReached()) {
            throw ValidationException::withMessages(['target' => __('rooms.target_reached')]);
        }
        if (! $scheduled) {
            abort_if($room->party !== null, 409);
            app(GameSetup::class)->requireReady($room, $settings);
            app(PartyMemories::class)->forget($room, keepDrawing: true);
        }
        app(GameSetup::class)->reset($room);

        return GameModes::for($settings['type'])->start($room, $settings);
    }

    /** @param array<string, mixed> $changes */
    public function save(Game $game, array $changes): void
    {
        if (isset($changes['state']) || isset($changes['status'])) {
            $changes['state'] = app(GameBonuses::class)->transition($game, $changes['state'] ?? $game->state, $changes['status'] ?? $game->status ?? 'active');
            $history = app(PartyAwards::class)->record($game->type, $game->state['highlights'] ?? [], $changes['state']);
            if ($history !== []) {
                $changes['state']['highlights'] = $history;
            }
        }
        $game->update($changes);
        if (config('broadcasting.default') !== 'null') {
            event(new RoomChanged($game->room->code));
        }
    }

    public function time(): float
    {
        return (float) now()->format('U.u');
    }

    /** @param Collection<int, RoomPlayer>|null $players */
    public function tick(Room $room, ?Collection $players = null): ?Game
    {
        $game = $this->active($room);
        if ($game === null) {
            return null;
        }
        $state = $game->state;
        $online = $players?->filter(fn (RoomPlayer $player) => $player->connected())->values() ?? $room->connectedPlayers();
        $blocked = ! $online->contains($room->participating(...)) || $room->screen_seen_at === null || $room->screen_seen_at->addSeconds(15)->lte(now());
        if ($blocked && $state['phase'] !== 'paused') {
            $state = $this->paused($state);
            $this->save($game, ['state' => $state]);
        }
        if ($state['phase'] === 'paused') {
            if (! $blocked && ! $state['manual_pause']) {
                $state['phase'] = 'resuming';
                $state['deadline'] = $this->time() + 5;
                $this->save($game, ['state' => $state]);
            }

            return $game;
        }
        if ($state['phase'] === 'resuming') {
            if ($state['deadline'] > $this->time()) {
                return $game;
            }
            $state['phase'] = $state['previous_phase'];
            $state['deadline'] += $state['remaining'];
            if ($game->type === 'drawing') {
                $state = app(DrawingGame::class)->resumed($room, $state);
            }
            $this->save($game, ['state' => $state]);
        }
        app(BonusClock::class)->tick($game);

        return GameModes::for($game->type)->tick($room, $game, $online);
    }

    /** @param array<string, mixed> $state
     * @return array<string, mixed>
     */
    public function paused(array $state): array
    {
        if ($state['phase'] !== 'paused') {
            $state['previous_phase'] = $state['phase'] === 'resuming' ? $state['previous_phase'] : $state['phase'];
            $state['remaining'] = $state['phase'] === 'resuming' ? $state['remaining'] : max(0, $state['deadline'] - $this->time());
            $state['phase'] = 'paused';
        }

        return $state;
    }

    public function withdraw(Room $room, RoomPlayer $player): void
    {
        $game = $this->active($room);
        if ($game === null) {
            return;
        }
        $state = $game->state;
        if ($game->type === 'drawing') {
            $state['queue'] = array_values(array_diff($state['queue'], [$player->id]));
        }
        $state['excluded'] = array_values(array_unique([...($state['excluded'] ?? []), $player->id]));
        $this->save($game, ['state' => $state]);
    }

    public function answer(Room $room, RoomPlayer $player, int $choice, int $gameId, int $roundNumber): void
    {
        $current = $this->active($room);
        abort_unless($current !== null && $current->id === $gameId && $current->state['number'] === $roundNumber, 409);
        $mode = GameModes::for($current->type);
        abort_unless($mode instanceof AcceptsChoice, 409);
        $mode->answer($room, $player, $gameId, $roundNumber, $choice);
    }

    public function control(Room $room, string $action, ?int $gameId = null): void
    {
        if ($action === 'lobby') {
            abort_if($this->active($room) !== null, 409);
            Game::where('room_id', $room->id)->where('status', 'finished')->update(['status' => 'dismissed']);

            return;
        }
        $game = $this->tick($room);
        abort_unless($game !== null && $game->status === 'active', 409);
        $state = $game->state;
        if ($action === 'pause') {
            $state = $this->paused($state);
            $state['manual_pause'] = true;
        } elseif ($action === 'resume') {
            abort_unless($state['phase'] === 'paused' && ! ($state['exhausted'] ?? false) && $room->screen_seen_at?->addSeconds(15)->gt(now()) && $room->players()->get()->contains(fn (RoomPlayer $player) => $player->connected()), 409);
            $state['manual_pause'] = false;
            $state['phase'] = 'resuming';
            $state['deadline'] = $this->time() + 5;
        } else {
            abort_unless($action === 'cancel' ? $game->id === $gameId : $state['phase'] === 'paused', 409);
            if ($game->type === 'drawing') {
                app(DrawingGame::class)->cancelRound($room, $game);
                $state = $game->state;
            }
            app(GameAudio::class)->retire($state['round']['payload']['audio_path'] ?? null);
            if ($game->type === 'chain') {
                $state['chains'] = [];
            } elseif (in_array($game->type, ['confession', 'connection'], true)) {
                unset($state['round']['text'],$state['round']['drafts'],$state['queue']);
            } elseif (in_array($game->type, SocialGame::TYPES, true)) {
                $state['round']['votes'] = [];
                unset($state['round']['solution'], $state['round']['words'], $state['round']['impostor']);
            }
            $this->save($game, ['status' => 'stopped', 'state' => $state]);

            return;
        }
        $this->save($game, ['state' => $state]);
    }

    /** @param array<string, mixed> $settings */
    public function recover(Room $room, array $settings): void
    {
        $game = $this->active($room);
        abort_unless($game !== null && $game->state['phase'] === 'paused' && ($game->state['exhausted'] ?? false), 409);
        $counts = app(RoomContentCatalog::class)->availability($room, ContentType::from($settings['type'] ?? $game->type), $settings['packs']);
        $required = $game->type === 'drawing' ? 3 : 1;
        if (($settings['allow_repeats'] ?? false) ? $counts['total'] < $required : $counts['unseen'] < $required) {
            throw ValidationException::withMessages(['packs' => __('rooms.contents_exhausted')]);
        }
        if ($game->type === 'blind_test') {
            app(BlindChoices::class)->ensureEnoughSongs();
        }
        $state = $game->state;
        $state['exhausted'] = false;
        $this->save($game, ['settings' => [...$game->settings, ...$settings], 'state' => $state]);
        $this->control($room, 'resume');
    }

    /** @return array<string, mixed>|null */
    public function advanceAndView(Room $room, ?RoomPlayer $me, bool $screen = false): ?array
    {
        // Select the latest ID before reading a potentially large drawing. Sorting JSON can exhaust MySQL's sort buffer.
        $game = $this->tick($room) ?? Game::where('id', Game::selectRaw('MAX(id)')->where('room_id', $room->id))
            ->where('status', 'finished')->first();

        return $this->project($room, $game, $me, $screen);
    }

    /** @return array<string, mixed>|null */
    public function project(Room $room, ?Game $game, ?RoomPlayer $me, bool $screen = false): ?array
    {
        if ($game?->status !== 'active' && $game?->status !== 'finished') {
            return null;
        }

        return [
            ...GameModes::for($game->type)->view($room, $game, $me, $screen),
            'bonuses' => app(GameBonuses::class)->view($game, $me, $screen),
        ];
    }
}
