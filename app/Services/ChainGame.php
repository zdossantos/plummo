<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

final class ChainGame implements GameMode
{
    /** @param array<string,mixed> $settings */
    public function start(Room $room, array $settings): Game
    {
        $ids = $room->connectedPlayers()->modelKeys();
        $minimum = GameModes::minimum('chain');
        if (count($ids) < $minimum) {
            throw ValidationException::withMessages(['players' => __('rooms.social_minimum', ['count' => $minimum])]);
        }
        $game = Game::create(['room_id' => $room->id, 'type' => 'chain', 'settings' => $settings, 'state' => ['number' => 0]]);
        $state = ['number' => 1, 'scores' => array_fill_keys($ids, 0), 'round' => ['participants' => $ids, 'answers' => [], 'awards' => []], 'chains' => [], 'index' => 0, 'excluded' => [], 'phase' => 'writing', 'previous_phase' => 'writing', 'manual_pause' => false, 'remaining' => 0, 'deadline' => app(GameEngine::class)->time() + 30];
        app(GameEngine::class)->save($game, ['state' => $state]);

        return $game;
    }

    /** Each participant moves one seat clockwise per step. Missing entries retain their slot.
     * @param array<string,mixed> $state */
    private function slot(array $state, int $id): int
    {
        $ids = $state['round']['participants'];

        return ((int) array_search($id, $ids, true) + count($ids) + 1 - $state['number']) % count($ids);
    }

    /** @param array<string,mixed> $state */
    private function eligible(array $state, RoomPlayer $player): bool
    {
        return $player->connected() && in_array($player->id, $state['round']['participants'], true) && ! in_array($player->id, $state['excluded'], true);
    }

    /** @param array<string,mixed> $data */
    public function submit(Room $room, RoomPlayer $player, array $data): void
    {
        $game = app(GameEngine::class)->tick($room);
        abort_unless($game && $game->type === 'chain' && $game->id === $data['game_id'] && $game->state['number'] === $data['round'], 409);
        $s = $game->state;
        abort_unless($this->eligible($s, $player), 403);
        abort_if(isset($s['round']['answers'][$player->id]) || ! in_array($s['phase'], ['writing', 'answer', 'drawing'], true), 409);
        $draw = $s['phase'] === 'drawing';
        if ($draw) {
            $strokes = $data['strokes'] ?? [];
            abort_unless($strokes && array_is_list($strokes) && count($strokes) <= 100, 422);
            $left = 3000;
            foreach ($strokes as $line) {
                abort_unless(is_array($line) && array_is_list($line) && $line && count($line) <= 200, 422);
                $left -= count($line);
                abort_if($left < 0, 422);
                foreach ($line as $point) {
                    abort_unless(is_array($point) && array_is_list($point) && count($point) === 2 && is_int($point[0]) && is_int($point[1]) && min($point) >= 0 && max($point) <= 1000, 422);
                }
            }
        } else {
            abort_if(trim($data['text'] ?? '') === '', 422);
        }
        $s['chains'][$this->slot($s, $player->id)][$s['number']] = ['player' => $player->id, 'text' => $draw ? null : $data['text'], 'strokes' => $draw ? $strokes : []];
        $s['round']['answers'][$player->id] = ['at' => app(GameEngine::class)->time()];
        app(GameEngine::class)->save($game, ['state' => $s]);
    }

    /** @param Collection<int, RoomPlayer> $online */
    public function tick(Room $room, Game $game, Collection $online): Game
    {
        $s = $game->state;
        $now = app(GameEngine::class)->time();
        if ($s['phase'] === 'reveal') {
            if ($s['deadline'] > $now) {
                return $game;
            }
            if (++$s['index'] >= count($s['round']['participants'])) {
                $s['phase'] = 'results';
                $s['chains'] = [];
                app(GameEngine::class)->save($game, ['status' => 'finished', 'state' => $s]);

                return $game;
            }
        } else {
            if ($s['deadline'] > $now && $online->contains(fn (RoomPlayer $p) => $this->eligible($s, $p) && ! isset($s['round']['answers'][$p->id]))) {
                return $game;
            }
            if ($s['number'] === 4) {
                $s['phase'] = 'reveal';
            } else {
                $s['phase'] = ++$s['number'] === 3 ? 'answer' : 'drawing';
                $s['round']['answers'] = [];
                $s['excluded'] = [];
            }
        }
        $s['deadline'] = $now + ($s['phase'] === 'reveal' ? 8 : 30);
        app(GameEngine::class)->save($game, ['state' => $s]);

        return $game;
    }

    /** @return array<string,mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen): array
    {
        $s = $game->state;
        $ids = $s['round']['participants'];
        $entries = [];
        if ($s['phase'] === 'reveal') {
            for ($i = 1; $i <= 4; $i++) {
                $entry = $s['chains'][$s['index']][$i] ?? null;
                $owner = $ids[($s['index'] + $i - 1) % count($ids)];
                $entries[] = $entry ?? ['player' => $owner, 'text' => null, 'strokes' => []];
            }
        }
        $private = null;
        if (! $screen && $me !== null) {
            $eligible = $this->eligible($s, $me);
            $sent = isset($s['round']['answers'][$me->id]);
            $previous = $eligible && in_array($s['phase'], ['drawing', 'answer'], true) ? ($s['chains'][$this->slot($s, $me->id)][$s['number'] - 1] ?? null) : null;
            if ($previous) {
                unset($previous['player']);
            }
            $private = ['eligible' => $eligible, 'answered' => $sent, 'submitted' => $sent, 'previous' => $previous];
        }

        return ['id' => $game->id, 'settings' => $game->settings, 'type' => 'chain', 'phase' => $s['phase'], 'exhausted' => false, 'targetReached' => false, 'deadline' => $s['deadline'], 'scores' => $s['scores'], 'round' => ['number' => $s['number'], 'total' => 4, 'participants' => $ids, 'index' => $s['index'], 'entries' => $entries, 'awards' => []], 'me' => $private];
    }
}
