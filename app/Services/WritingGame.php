<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

abstract class WritingGame implements GameMode
{
    protected const ContentType TYPE = ContentType::Phrase;

    protected const int MIN_ENTRIES = 1;

    protected const int VOTE_SECONDS = 30;

    protected const int REVEAL_SECONDS = 3;

    /** @param array<string,mixed> $payload
     * @return array<string,mixed>
     */
    abstract protected function prompt(array $payload): array;

    /** @param array<string,mixed> $round
     * @return list<array<string,mixed>>
     */
    abstract protected function entries(Game $game, array $round): array;

    /** @param array<string,mixed> $round
     * @return array<int,int>
     */
    abstract protected function awards(array $round): array;

    /** @param array<string,mixed> $round */
    abstract protected function canVote(array $round, int $player): bool;

    abstract public function displayDuration(string $text): float;

    public function __construct(private GameEngine $engine, private RoomContentCatalog $catalog) {}

    /** @param array<string, mixed> $settings */
    public function start(Room $room, array $settings): Game
    {
        $players = $room->connectedPlayers()->modelKeys();
        if (count($players) < GameModes::minimum(static::TYPE->value)) {
            throw ValidationException::withMessages(['players' => __('rooms.'.static::TYPE->value.'_minimum')]);
        }
        $counts = $this->catalog->availability($room, static::TYPE, $settings['packs']);
        if (($settings['allow_repeats'] ?? false) ? $counts['total'] < 1 : $counts['unseen'] < $settings['rounds']) {
            throw ValidationException::withMessages(['packs' => __('rooms.contents_exhausted')]);
        }
        $game = Game::create(['room_id' => $room->id, 'type' => static::TYPE->value, 'settings' => $settings, 'state' => ['scores' => [], 'number' => 0]]);
        $this->nextRound($room, $game, $players);

        return $game;
    }

    /** @param array<int,int|string> $players */
    private function nextRound(Room $room, Game $game, array $players): void
    {
        if (static::TYPE === ContentType::Bluff && count($players) < GameModes::minimum(static::TYPE->value)) {
            $state = $game->state;
            if (($state['phase'] ?? null) !== 'waiting') {
                $state['phase'] = 'waiting';
                $this->engine->save($game, ['state' => $state]);
            }

            return;
        }
        try {
            $content = $this->catalog->reveal($room, static::TYPE, $game->settings['packs'], 1, $game->settings['allow_repeats'] ?? false)->firstOrFail();
        } catch (ValidationException $exception) {
            if (! isset($game->state['round'])) {
                throw $exception;
            }
            $state = $game->state;
            $state['previous_phase'] = 'reveal';
            $state['phase'] = 'paused';
            $state['remaining'] = 0.0;
            $state['exhausted'] = true;
            $state['manual_pause'] = true;
            $this->engine->save($game, ['state' => $state]);

            return;
        }
        $this->engine->save($game, ['state' => [
            'scores' => $game->state['scores'] + array_fill_keys($players, 0),
            'number' => $game->state['number'] + 1, 'phase' => 'writing', 'previous_phase' => 'writing',
            'remaining' => 0.0, 'manual_pause' => false, 'deadline' => $this->engine->time() + $game->settings['duration'],
            'round' => ['content_id' => $content->id, ...$this->prompt($content->payload), 'participants' => $players,
                'drafts' => [], 'submitted' => [], 'entries' => [], 'index' => 0, 'votes' => [], 'awards' => []],
        ]]);
    }

    private function current(Room $room, RoomPlayer $player, int $gameId, int $round, string $phase): Game
    {
        $game = $this->engine->tick($room);
        abort_unless($game !== null && $game->type === static::TYPE->value && $game->id === $gameId && $game->state['number'] === $round && $game->state['phase'] === $phase, 409);
        abort_unless($player->eligibleForRound($game->state), 403);

        return $game;
    }

    protected function submission(string $text): bool|string
    {
        return true;
    }

    public function write(Room $room, RoomPlayer $player, string $text, bool $submit, int $gameId, int $round): void
    {
        $game = $this->current($room, $player, $gameId, $round, 'writing');
        $state = $game->state;
        abort_if(isset($state['round']['submitted'][$player->id]), 409);
        $state['round']['drafts'][$player->id] = $text;
        if ($submit) {
            $state['round']['submitted'][$player->id] = $this->submission($text);
        }
        $this->engine->save($game, ['state' => $state]);
        $this->tick($room, $game, $room->connectedPlayers());
    }

    public function vote(Room $room, RoomPlayer $player, string $choice, int $gameId, int $round): void
    {
        $game = $this->current($room, $player, $gameId, $round, 'voting');
        $state = $game->state;
        abort_if(isset($state['round']['votes'][$player->id]), 409);
        abort_unless($this->canVote($state['round'], $player->id), 403);
        $entry = array_find($state['round']['entries'], fn ($entry) => $entry['id'] === $choice);
        if ($entry === null) {
            throw ValidationException::withMessages(['choice' => __('rooms.'.static::TYPE->value.'_invalid_vote')]);
        }
        abort_if(in_array($player->id, $entry['authors'] ?? [$entry['author']], true), 403);
        $state['round']['votes'][$player->id] = $choice;
        $this->engine->save($game, ['state' => $state]);
        $this->tick($room, $game, $room->connectedPlayers());
    }

    /** @param array<string, mixed> $state */
    private function finishRound(Room $room, Game $game, array $state): void
    {
        $state['round']['awards'] = $this->awards($state['round']);
        $room->creditRound($state);
        $state['phase'] = 'reveal';
        $state['deadline'] = $this->engine->time() + static::REVEAL_SECONDS;
        $this->engine->save($game, ['state' => $state]);
    }

    /** @param Collection<int, RoomPlayer> $online */
    public function tick(Room $room, Game $game, Collection $online): Game
    {
        $state = $game->state;
        $time = $this->engine->time();
        $players = $online->filter(fn ($player) => $player->eligibleForRound($state));
        if ($state['phase'] === 'writing' && ($state['deadline'] <= $time || $players->every(fn ($player) => isset($state['round']['submitted'][$player->id])))) {
            $entries = $this->entries($game, $state['round']);
            $state['round']['entries'] = $entries;
            if (count($entries) < static::MIN_ENTRIES) {
                $this->finishRound($room, $game, $state);

                return $game;
            }
            $state['phase'] = 'presenting';
            $state['deadline'] = $time + $this->displayDuration($entries[0]['text']);
            $this->engine->save($game, ['state' => $state]);
        } elseif ($state['phase'] === 'presenting' && $state['deadline'] <= $time) {
            do {
                $state['round']['index']++;
                if ($state['round']['index'] >= count($state['round']['entries'])) {
                    $state['phase'] = 'voting';
                    $state['deadline'] += static::VOTE_SECONDS;
                    break;
                }
                $state['deadline'] += $this->displayDuration($state['round']['entries'][$state['round']['index']]['text']);
            } while ($state['deadline'] <= $time);
            $this->engine->save($game, ['state' => $state]);
        } elseif ($state['phase'] === 'voting') {
            if ($state['deadline'] <= $time || $players->filter(fn ($player) => $this->canVote($state['round'], $player->id))->every(fn ($player) => isset($state['round']['votes'][$player->id]))) {
                $this->finishRound($room, $game, $state);
            }
        } elseif ($state['phase'] === 'reveal' && $state['deadline'] <= $time) {
            $target = $room->targetReached();
            if ($state['number'] >= $game->settings['rounds'] || $target) {
                $state['phase'] = 'results';
                $this->engine->save($game, ['state' => $state, 'status' => 'finished']);
            } else {
                $this->nextRound($room, $game, $online->modelKeys());
            }
        } elseif ($state['phase'] === 'waiting') {
            $this->nextRound($room, $game, $online->modelKeys());
        }

        return $game;
    }
}
