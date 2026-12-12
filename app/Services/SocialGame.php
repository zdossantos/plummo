<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

class SocialGame implements AcceptsChoice
{
    public const TYPES = ['social', 'affinity', 'impostor'];

    private const PASS = 8;

    /** @param array<string,mixed> $settings */
    public function start(Room $room, array $settings): Game
    {
        $type = $settings['type'];
        $players = $this->players($room);
        if (count($players) < $this->minimum($type)) {
            throw ValidationException::withMessages(['players' => __('rooms.social_minimum', ['count' => $this->minimum($type)])]);
        }
        $total = $settings['rounds'] * ($type === 'affinity' ? count($players) : 1);
        $counts = app(RoomContentCatalog::class)->availability($room, ContentType::from($type), $settings['packs']);
        if (($settings['allow_repeats'] ?? false) ? $counts['total'] < 1 : $counts['unseen'] < $total) {
            throw ValidationException::withMessages(['packs' => __('rooms.contents_exhausted')]);
        }
        $game = Game::create(['room_id' => $room->id, 'type' => $type, 'settings' => $settings, 'state' => ['scores' => [], 'total' => $total, 'number' => 0]]);
        $this->next($room, $game);

        return $game;
    }

    private function minimum(string $type): int
    {
        return $type === 'impostor' ? 4 : 3;
    }

    /** @return list<int> */
    private function players(Room $room): array
    {
        return array_values($room->players()->orderBy('id')->get()->filter(fn (RoomPlayer $player) => $room->participating($player))->map(fn (RoomPlayer $player): int => $player->id)->all());
    }

    private function next(Room $room, Game $game): void
    {
        $players = $this->players($room);
        $state = $game->state;
        if (count($players) < $this->minimum($game->type)) {
            if (($state['phase'] ?? '') !== 'waiting') {
                $state['phase'] = 'waiting';
                app(GameEngine::class)->save($game, ['state' => $state]);
            }

            return;
        }
        try {
            $content = app(RoomContentCatalog::class)->reveal($room, ContentType::from($game->type), $game->settings['packs'], 1, $game->settings['allow_repeats'] ?? false)->firstOrFail();
        } catch (ValidationException $exception) {
            if (! isset($state['round'])) {
                throw $exception;
            }
            $state['previous_phase'] = 'reveal';
            $state['phase'] = 'paused';
            $state['remaining'] = 0.0;
            $state['exhausted'] = $state['manual_pause'] = true;
            app(GameEngine::class)->save($game, ['state' => $state]);

            return;
        }
        $round = ['participants' => $players, 'votes' => [], 'awards' => [], 'question' => $content->payload['question'] ?? '', 'totals' => [], 'winners' => []];
        $phase = 'voting';
        $duration = $game->settings['duration'];
        $queue = [];
        if ($game->type === 'affinity') {
            $queue = array_values(array_intersect($state['queue'] ?? [], $players));
            if ($queue === []) {
                $queue = $players;
                shuffle($queue);
            }
            $round['subject'] = array_shift($queue);
            $round['choices'] = $content->payload['choices'];
            $phase = 'selecting';
        } elseif ($game->type === 'impostor') {
            $round['impostor'] = $players[array_rand($players)];
            $round['words'] = [$content->payload['word'], $content->payload['other']];
            shuffle($round['words']);
            $phase = 'preparing';
            $duration = 8 * count($players);
        }
        app(GameEngine::class)->save($game, ['state' => [
            'number' => $state['number'] + 1, 'total' => $state['total'], 'phase' => $phase, 'previous_phase' => $phase,
            'remaining' => 0.0, 'manual_pause' => false, 'deadline' => app(GameEngine::class)->time() + $duration,
            'queue' => $queue, 'scores' => $state['scores'] + array_fill_keys($players, 0), 'round' => $round,
        ]]);
    }

    public function answer(Room $room, RoomPlayer $player, int $gameId, int $roundNumber, int $choice): void
    {
        $game = app(GameEngine::class)->tick($room);
        abort_unless($game && $game->id === $gameId && $game->state['number'] === $roundNumber && in_array($game->state['phase'], ['selecting', 'voting'], true), 409);
        $state = $game->state;
        $round = $state['round'];
        abort_unless($player->connected() && in_array($player->id, $round['participants'], true) && ! in_array($player->id, $state['excluded'] ?? [], true), 403);
        if ($choice !== self::PASS && ($game->type === 'affinity' ? ! isset($round['choices'][$choice]) : ! isset($round['participants'][$choice]) || in_array($round['participants'][$choice], $state['excluded'] ?? [], true))) {
            throw ValidationException::withMessages(['choice' => __('rooms.bluff_invalid_vote')]);
        }
        if ($state['phase'] === 'selecting') {
            abort_unless($round['subject'] === $player->id, 403);
            if ($choice === self::PASS) {
                $this->finish($room, $game, $state, true);

                return;
            }
            $state['round']['solution'] = $choice;
            $state['phase'] = 'voting';
            $state['deadline'] = app(GameEngine::class)->time() + $game->settings['duration'];
        } else {
            abort_if(($round['subject'] ?? null) === $player->id, 403);
            abort_if(isset($round['votes'][$player->id]), 409);
            $state['round']['votes'][$player->id] = $choice;
        }
        app(GameEngine::class)->save($game, ['state' => $state]);
        $this->tick($room, $game, $room->connectedPlayers());
    }

    /** @param array<int,int> $totals
     * @return list<int>
     */
    public function leaders(array $totals): array
    {
        if ($totals === [] || array_sum($totals) < 2 || min($totals) === max($totals)) {
            return [];
        }

        return array_keys($totals, max($totals), true);
    }

    /** @param array<string,mixed> $state */
    private function finish(Room $room, Game $game, array $state, bool $canceled = false): void
    {
        $round = $state['round'];
        $round['canceled'] = $canceled;
        $participants = array_diff($round['participants'], $state['excluded'] ?? []);
        $candidates = $round['choices'] ?? $participants;
        $votes = array_filter(array_intersect_key($round['votes'], array_flip($participants)), fn ($choice) => isset($candidates[$choice]));
        if (! $canceled) {
            if ($game->type === 'affinity') {
                $correct = [$round['solution']];
            } else {
                $round['totals'] = array_fill_keys($participants, 0);
                foreach ($votes as $choice) {
                    $round['totals'][$participants[$choice]]++;
                }
                $round['winners'] = $this->leaders($round['totals']);
                if ($game->type === 'impostor') {
                    $caught = $round['winners'] === [$round['impostor']];
                    if (! $caught && count($votes) >= 2) {
                        $round['awards'][$round['impostor']] = 65;
                    }
                    $correct = $caught ? [array_search($round['impostor'], $participants, true)] : [];
                    unset($votes[$round['impostor']]);
                } else {
                    $correct = array_keys(array_intersect($participants, $round['winners']));
                }
            }
            foreach ($votes as $id => $choice) {
                if (in_array($choice, $correct, true)) {
                    $round['awards'][$id] = 65;
                }
            }
        }
        foreach ($round['awards'] as $id => $points) {
            $state['scores'][$id] += $points;
            $room->players()->whereKey($id)->increment('score', $points);
        }
        $round['votes'] = [];
        $state['round'] = $round;
        $state['phase'] = 'reveal';
        $state['deadline'] = app(GameEngine::class)->time() + 6;
        app(GameEngine::class)->save($game, ['state' => $state]);
    }

    /** @param Collection<int, RoomPlayer> $online */
    public function tick(Room $room, Game $game, Collection $online): Game
    {
        $state = $game->state;
        $round = $state['round'];
        $time = app(GameEngine::class)->time();
        if ($state['phase'] === 'waiting' || ($state['phase'] === 'reveal' && $state['deadline'] <= $time)) {
            if ($state['number'] >= $state['total'] || ($room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target)) {
                $state['phase'] = 'results';
                app(GameEngine::class)->save($game, ['state' => $state, 'status' => 'finished']);
            } else {
                $this->next($room, $game);
            }

            return $game;
        }
        if ($state['phase'] === 'reveal') {
            return $game;
        }
        $excluded = array_values(array_unique([...($state['excluded'] ?? []), ...array_diff($round['participants'], $online->filter($room->participating(...))->modelKeys())]));
        if ($excluded !== ($state['excluded'] ?? [])) {
            $state['excluded'] = $excluded;
            app(GameEngine::class)->save($game, ['state' => $state]);
        }
        $active = array_diff($round['participants'], $excluded);
        if (count($active) < $this->minimum($game->type)) {
            $state['phase'] = 'waiting';
            $state['round']['votes'] = [];
            $state['round']['canceled'] = true;
            app(GameEngine::class)->save($game, ['state' => $state]);
        } elseif (in_array($round['impostor'] ?? $round['subject'] ?? null, $excluded, true)) {
            $this->finish($room, $game, $state, true);
        } elseif ($state['phase'] === 'selecting' && $state['deadline'] <= $time) {
            $this->finish($room, $game, $state, true);
        } elseif ($state['phase'] === 'preparing' && $state['deadline'] <= $time) {
            $state['phase'] = 'voting';
            $state['deadline'] = $time + $game->settings['duration'];
            app(GameEngine::class)->save($game, ['state' => $state]);
        } elseif ($state['phase'] === 'voting' && ($state['deadline'] <= $time || array_diff($active, array_keys($round['votes']), [$round['subject'] ?? null]) === [])) {
            $this->finish($room, $game, $state);
        }

        return $game;
    }

    /** @return array<string,mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen = false): array
    {
        if ($screen) {
            $me = null;
        }
        $state = $game->state;
        $round = $state['round'];
        $phase = $state['phase'];
        $revealed = in_array($phase, ['reveal', 'results'], true) && ! ($round['canceled'] ?? false);
        $excluded = $state['excluded'] ?? [];
        $eligible = $me?->connected() && in_array($me->id, $round['participants'], true) && ! in_array($me->id, $excluded, true);
        $subject = $round['subject'] ?? null;

        return ['id' => $game->id, 'type' => $game->type, 'settings' => $game->settings, 'exhausted' => $state['exhausted'] ?? false,
            'targetReached' => $game->status === 'finished' && $room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target,
            'phase' => $phase, 'deadline' => $state['deadline'], 'scores' => $state['scores'],
            'round' => ['number' => $state['number'], 'total' => $state['total'], 'question' => $round['question'],
                'candidates' => array_map(fn ($id) => in_array($id, $excluded, true) ? null : $id, $round['participants']),
                'choices' => $round['choices'] ?? [], 'subject' => $subject, 'solution' => $revealed ? ($round['solution'] ?? null) : null,
                'impostor' => $revealed ? ($round['impostor'] ?? null) : null, 'words' => $revealed ? ($round['words'] ?? []) : [],
                'awards' => [], 'totals' => $revealed ? $round['totals'] : [], 'winners' => $revealed ? $round['winners'] : [], 'canceled' => $round['canceled'] ?? false],
            'me' => $me === null ? null : ['eligible' => $eligible, 'answered' => isset($round['votes'][$me->id]),
                'canVote' => $eligible && ($phase === 'selecting' ? $subject === $me->id : ($phase === 'voting' && $subject !== $me->id)) && ! isset($round['votes'][$me->id]),
                'word' => $eligible && isset($round['words']) && in_array($phase, ['preparing', 'voting'], true) ? $round['words'][(int) ($me->id === $round['impostor'])] : null,
                'points' => $revealed ? ($round['awards'][$me->id] ?? 0) : null]];
    }
}
