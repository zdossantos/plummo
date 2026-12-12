<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

class MiniGames implements AcceptsChoice
{
    public const TYPES = ['mini_games', 'confession', 'connection'];

    /** @param array<string, mixed> $settings */
    public function start(Room $room, array $settings): Game
    {
        if ($settings['type'] === 'confession') {
            $settings = GameSetup::normalize($settings);
            $settings['trials'] = ['author'];
        }
        $count = $this->players($room)->count();
        if ($settings['type'] === 'connection') {
            $settings = GameSetup::normalize($settings);
            $settings['trials'] = ['connection'];
        }
        $available = $this->available($settings['type'], $count);
        if (array_diff($settings['trials'], $available) !== []) {
            throw ValidationException::withMessages(['trials' => __('rooms.mini_unavailable')]);
        }
        $game = Game::create(['room_id' => $room->id, 'type' => $settings['type'], 'settings' => [...$settings, 'packs' => []], 'state' => ['scores' => [], 'number' => 0, 'bag' => []]]);
        $this->next($room, $game);

        return $game;
    }

    /** @return list<string> */
    private function available(string $type, int $count): array
    {
        if ($type === 'connection') {
            return $count >= 2 ? ['connection'] : [];
        }

        return app(MiniGameScenes::class)->available($count);
    }

    /** @return Collection<int, RoomPlayer> */
    private function players(Room $room): Collection
    {
        return $room->players()->orderBy('id')->get()->filter(fn (RoomPlayer $player) => $room->participating($player))->values();
    }

    private function next(Room $room, Game $game): void
    {
        $players = array_values($this->players($room)->map(fn (RoomPlayer $player): int => $player->id)->all());
        $available = array_values(array_intersect($game->settings['trials'], $this->available($game->type, count($players))));
        $state = $game->state;
        if ($available === []) {
            if (($state['phase'] ?? null) !== 'waiting') {
                $state['phase'] = 'waiting';
                $state['previous_phase'] = 'waiting';
                $state['deadline'] = app(GameEngine::class)->time();
                app(GameEngine::class)->save($game, ['state' => $state]);
            }

            return;
        }
        $bag = array_values(array_intersect($state['bag'], $available));
        if ($bag === []) {
            $bag = $available;
            shuffle($bag);
            if (count($bag) > 1 && $bag[0] === ($state['trial'] ?? null)) {
                [$bag[0], $bag[1]] = [$bag[1], $bag[0]];
            }
        }
        $trial = array_shift($bag);
        $payload = $game->type === 'connection'
            ? app(ConnectionGame::class)->prepare($state, $game->settings['variant'], $players)
            : app(MiniGameScenes::class)->generate($trial);
        if ($game->type === 'confession') {
            $payload['question'] = 'confession_'.$game->settings['intimacy'].'_'.random_int(1, 8);
        }
        $phase = in_array($trial, ['author', 'connection'], true) ? 'writing' : ($payload['observe'] > 0 ? 'observing' : 'answer');
        $duration = match ($phase) {
            'writing' => $game->type === 'connection' ? $game->settings['duration'] : 30, 'observing' => $payload['observe'], default => $game->settings['duration'],
        };
        $state = [...$state, 'scores' => $state['scores'] + array_fill_keys($players, 0), 'number' => $state['number'] + 1, 'bag' => $bag, 'trial' => $trial, 'excluded' => [], 'phase' => $phase, 'previous_phase' => $phase, 'remaining' => 0, 'manual_pause' => false, 'deadline' => app(GameEngine::class)->time() + $duration, 'round' => ['payload' => $payload, 'participants' => $players, 'answers' => [], 'awards' => [], 'drafts' => [], 'submitted' => [], 'author' => null]];
        app(GameEngine::class)->save($game, ['state' => $state]);
    }

    /** @param array<string,mixed> $state */
    private function presentEntry(Room $room, Game $game, array &$state): void
    {
        $round = &$state['round'];
        if ($game->type === 'confession') {
            $author = array_shift($state['queue']);
            $round['answers'] = [];
            $round['awards'] = [];
        } else {
            $author = (int) array_rand(array_filter($round['drafts'], fn ($text) => trim($text) !== ''));
        }
        $round['author'] = $author;
        $round['text'] = $round['drafts'][$author];
        if ($game->type === 'confession') {
            unset($round['drafts'][$author]);
        }
        $people = $room->players()->whereIn('id', $round['participants'])->orderBy('id')->get();
        $round['payload']['choices'] = $people->pluck('name')->map(fn ($name, $index) => ($index + 1).' · '.$name)->all();
        $round['payload']['correct'] = array_search($author, $people->modelKeys(), true);
        $state['phase'] = 'answer';
        $state['deadline'] = app(GameEngine::class)->time() + $game->settings['duration'];
    }

    /** @param Collection<int, RoomPlayer> $online */
    public function tick(Room $room, Game $game, Collection $online): Game
    {
        $state = $game->state;
        if ($state['phase'] === 'waiting') {
            $this->next($room, $game);
        } elseif ($state['phase'] === 'observing' && $state['deadline'] <= app(GameEngine::class)->time()) {
            $state['phase'] = 'answer';
            $state['deadline'] = app(GameEngine::class)->time() + $game->settings['duration'];
            app(GameEngine::class)->save($game, ['state' => $state]);
        } elseif ($state['phase'] === 'writing') {
            $waiting = $online->filter($room->participating(...))->filter(fn ($p) => $this->eligible($p, $state) && ! isset($state['round']['submitted'][$p->id]));
            if ($waiting->isEmpty() || $state['deadline'] <= app(GameEngine::class)->time()) {
                if ($game->type === 'connection') {
                    $this->revealConnection($room, $game, $state);

                    return $game;
                }
                $entries = array_filter($state['round']['drafts'], fn ($text) => trim($text) !== '');
                if ($entries === []) {
                    $state['phase'] = 'reveal';
                    $state['deadline'] = app(GameEngine::class)->time() + 4;
                } else {
                    if ($game->type === 'confession') {
                        $state['queue'] = array_keys($entries);
                        shuffle($state['queue']);
                        $state['total'] = count($entries);
                    }
                    $this->presentEntry($room, $game, $state);
                }
                app(GameEngine::class)->save($game, ['state' => $state]);
            }
        } elseif ($state['phase'] === 'answer') {
            $waiting = $online->filter($room->participating(...))->filter(fn ($p) => $this->eligible($p, $state) && ! isset($state['round']['answers'][$p->id]));
            if ($waiting->isEmpty() || $state['deadline'] <= app(GameEngine::class)->time()) {
                $this->finish($room, $game);
            }
        } elseif ($state['phase'] === 'reveal' && $state['deadline'] <= app(GameEngine::class)->time()) {
            if ($state['number'] >= ($state['total'] ?? $game->settings['rounds']) || ($room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target)) {
                $state['phase'] = 'results';
                if (in_array($game->type, ['confession', 'connection'], true)) {
                    unset($state['round']['text'],$state['queue']);
                    $state['round']['drafts'] = [];
                }
                app(GameEngine::class)->save($game, ['state' => $state, 'status' => 'finished']);
            } elseif ($game->type === 'confession') {
                $state['number']++;
                $this->presentEntry($room, $game, $state);
                app(GameEngine::class)->save($game, ['state' => $state]);
            } else {
                $this->next($room, $game);
            }
        }

        return $game;
    }

    /** @param array<string, mixed> $state */
    private function eligible(RoomPlayer $player, array $state): bool
    {
        return $player->connected() && in_array($player->id, $state['round']['participants'], true) && ! in_array($player->id, $state['excluded'] ?? [], true) && ($state['phase'] === 'writing' || $state['round']['author'] !== $player->id);
    }

    private function current(Room $room, RoomPlayer $player, int $id, int $round, string $phase): Game
    {
        $game = app(GameEngine::class)->tick($room);
        abort_unless($game !== null && in_array($game->type, self::TYPES, true) && $game->id === $id && $game->state['number'] === $round && $game->state['phase'] === $phase, 409);
        abort_unless($this->eligible($player, $game->state), 403);

        return $game;
    }

    public function write(Room $room, RoomPlayer $player, int $id, int $round, string $text, bool $submit): void
    {
        $game = $this->current($room, $player, $id, $round, 'writing');
        $state = $game->state;
        abort_if(isset($state['round']['submitted'][$player->id]), 409);
        abort_if($game->type !== 'mini_games' && ! $submit, 422);
        if ($game->type === 'connection' && trim($text) !== '' && (mb_strlen($text) > 32 || app(ConnectionGame::class)->key($text) === '')) {
            throw ValidationException::withMessages(['text' => __('rooms.connection_format')]);
        }
        $state['round']['drafts'][$player->id] = trim($text);
        if ($submit) {
            $state['round']['submitted'][$player->id] = true;
        }
        app(GameEngine::class)->save($game, ['state' => $state]);
        $this->tick($room, $game, $room->connectedPlayers());
    }

    public function answer(Room $room, RoomPlayer $player, int $gameId, int $roundNumber, int $choice): void
    {
        $game = $this->current($room, $player, $gameId, $roundNumber, 'answer');
        if ($choice >= count($game->state['round']['payload']['choices'])) {
            throw ValidationException::withMessages(['choice' => __('rooms.mini_invalid_choice')]);
        }
        $state = $game->state;
        abort_if(isset($state['round']['answers'][$player->id]), 409);
        $state['round']['answers'][$player->id] = ['choice' => $choice, 'at' => app(GameEngine::class)->time()];
        app(GameEngine::class)->save($game, ['state' => $state]);
        $this->tick($room, $game, $room->connectedPlayers());
    }

    /** @param array<string,mixed> $state */
    private function revealConnection(Room $room, Game $game, array $state): void
    {
        $round = &$state['round'];
        $payload = $round['payload'];
        $round['awards'] = app(ConnectionGame::class)->awards($payload['variant'], $round['drafts'], $round['participants'], $payload['teams']);
        foreach ($round['awards'] as $id => $points) {
            $state['scores'][$id] += $points;
            $room->players()->whereKey($id)->increment('score', $points);
        }
        $state['phase'] = 'reveal';
        $state['deadline'] = app(GameEngine::class)->time() + 8;
        app(PartyService::class)->scored($room, $game, $round);
        app(GameEngine::class)->save($game, ['state' => $state]);
    }

    private function finish(Room $room, Game $game): void
    {
        $state = $game->state;
        $correct = collect($game->answers())->filter(fn ($answer) => isset($answer['choice']) && $answer['choice'] === $state['round']['payload']['correct'])->sortBy('at');
        $count = count($state['round']['participants']) - ($state['round']['author'] !== null ? 1 : 0);
        $rank = 1;
        foreach ($correct->groupBy(fn ($answer) => sprintf('%.6f', $answer['at']), true) as $tied) {
            $points = app(Scoring::class)->rapid($count, $rank, $tied->count());
            foreach ($tied as $id => $answer) {
                $state['round']['awards'][$id] = $points;
                $state['scores'][$id] += $points;
                $room->players()->whereKey($id)->increment('score', $points);
            }
            $rank += $tied->count();
        }
        $state['phase'] = 'reveal';
        $state['deadline'] = app(GameEngine::class)->time() + 4;
        app(PartyService::class)->scored($room, $game, $state['round']);
        app(GameEngine::class)->save($game, ['state' => $state]);
    }

    private function label(string $kind, string $value): string
    {
        if ($kind === 'color') {
            return __('plummo.palette.'.$value);
        }
        if ($kind === 'accessory') {
            return __('plummo.items.'.$value);
        }

        return $value;
    }

    /** @return array<string, mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen): array
    {
        $state = $game->state;
        $round = $state['round'];
        $payload = $round['payload'];
        $phase = in_array($state['phase'], ['paused', 'resuming'], true) ? $state['previous_phase'] : $state['phase'];
        $revealed = in_array($phase, ['reveal', 'results'], true);
        $elapsed = $phase === 'observing' ? max(0, $payload['observe'] - (in_array($state['phase'], ['paused', 'resuming'], true) ? $state['remaining'] : max(0, $state['deadline'] - app(GameEngine::class)->time()))) : $payload['observe'];
        $args = $payload['args'];
        if ($state['trial'] === 'hide') {
            $args['color'] = $this->label('color', $args['color']);
            $args['accessory'] = $this->label('accessory', $args['accessory']);
        }
        $scene = $screen && ($state['trial'] !== 'memory' || $phase === 'observing' || $revealed) ? $payload['scene'] : null;

        $connection = $game->type === 'connection' ? [
            'variant' => $payload['variant'],
            'teams' => $payload['teams'],
            'responses' => $phase === 'reveal' && ($screen || $me?->connected()) ? $round['drafts'] : [],
        ] : [];

        return ['id' => $game->id, 'type' => $game->type, 'settings' => $game->settings, 'exhausted' => false, 'targetReached' => $game->status === 'finished' && $room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target, 'phase' => $state['phase'], 'deadline' => $state['deadline'], 'scores' => $state['scores'], 'round' => [...$connection, 'number' => $state['number'], 'total' => $state['total'] ?? $game->settings['rounds'], 'trial' => $state['trial'], 'question' => $phase === 'observing' ? __('rooms.mini_observe_'.$state['trial']) : __('rooms.'.$payload['question'], $args), 'text' => $phase === 'writing' ? null : ($round['text'] ?? null), 'scene' => $scene, 'elapsed' => $elapsed, 'observeDuration' => $payload['observe'], 'scenePhase' => $phase, 'participants' => in_array($state['trial'], ['author', 'connection'], true) ? $round['participants'] : [], 'choices' => in_array($phase, ['observing', 'writing'], true) ? [] : array_map(fn ($value) => $this->label($payload['choiceKind'], $value), $payload['choices']), 'correct' => $revealed ? $payload['correct'] : null, 'answers' => $revealed ? array_map(fn ($answer) => $answer['choice'], $round['answers']) : [], 'awards' => $revealed ? $round['awards'] : []], 'me' => $me === null ? null : ['authorNumber' => ($index = array_search($me->id, array_values($round['participants']), true)) === false ? null : $index + 1, 'eligible' => $this->eligible($me, $state), 'draft' => $round['drafts'][$me->id] ?? '', 'submitted' => isset($round['submitted'][$me->id]), 'answered' => isset($round['answers'][$me->id]), 'choice' => $round['answers'][$me->id]['choice'] ?? null, 'points' => $revealed ? ($round['awards'][$me->id] ?? 0) : null]];
    }
}
