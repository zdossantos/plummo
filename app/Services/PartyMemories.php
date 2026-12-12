<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class PartyMemories
{
    /**
     * @param  array<string, mixed>|null  $game
     * @param  Collection<int, RoomPlayer>  $players
     * @return array<string, mixed>
     */
    public function view(Room $room, ?RoomPlayer $me, bool $screen, ?array $game, Collection $players): array
    {
        if (! $screen && (! $me?->connected() || $me->removed_at !== null)) {
            return [];
        }

        $eligible = $players->filter(fn (RoomPlayer $player) => $player->removed_at === null && $player->occupiesPlace())->modelKeys();
        $extra = [];
        $memory = $room->memories ?? [];
        $choices = array_intersect_key($memory['personalities'] ?? [], array_flip($eligible));
        if ($choices) {
            $extra['personalities'] = $choices;
        }
        foreach (['consent', 'drawing'] as $key) {
            if (! $screen && ($memory[$key]['artist'] ?? null) === $me->id) {
                $extra['owned'][] = ['game_id' => $memory[$key]['game_id'], 'round' => $memory[$key]['round']];
            }
        }
        $party = $room->party;
        $ceremony = ($party['phase'] ?? null) === 'awards';
        $ids = $party['game_ids'] ?? [];
        $id = $ceremony ? end($ids) : ($game['id'] ?? null);
        if (! $id || (! $ceremony && ($party || ($game['phase'] ?? '') !== 'results'))) {
            return $extra;
        }
        // Select only the anonymous aggregate history, never a drawing or a private round.
        $games = Game::where('room_id', $room->id)
            ->whereIn('id', $ceremony ? $ids : [$id])
            ->whereIn('status', ['finished', 'dismissed'])
            ->orderBy('id')->get(['id', 'updated_at', 'state->highlights as history', 'state->scores as podium']);
        $last = $games->find($id);
        if (! $last instanceof Game) {
            return $extra;
        }

        $history = $games->map(static fn (Game $entry) => json_decode($entry->getAttribute('history') ?? '[]', true) ?? [])->all();
        $service = app(PartyAwards::class);
        $awards = $service->best($history, array_values($eligible));
        $recap = $service->recap($history, array_values($eligible));
        if ($ceremony && ! $screen && isset($party['baseline'][$me->id])) {
            $podiums = $games->map(static fn (Game $entry) => json_decode($entry->getAttribute('podium') ?? '[]', true) ?? [])->all();
            $extra['personal'] = $service->personal($podiums, array_values($eligible), $me->id);
            $titles = [];
            foreach ($awards as $award) {
                if (in_array($me->id, $award['ids'], true)) {
                    $titles[] = $award['kind'];
                }
            }
            $connected = $players->filter(fn (RoomPlayer $player) => $player->removed_at === null && $player->connected())->modelKeys();
            $public = array_intersect_key($party, array_flip(['duelStars', 'tandem', 'rivals', 'oracle']));
            $titles = array_merge($titles, $service->distinctions($public, array_values($connected), $me->id));
            $titles[] = $extra['personal']['title'];
            $extra['personal']['titles'] = $titles;
            $extra['personal']['title'] = $titles[0];
        }
        $replay = $room->memories['replay'] ?? null;
        $playing = ($replay['game'] ?? null) === $id;
        $start = $playing ? $replay['at'] : $last->updated_at?->timestamp;

        return [...$extra, 'gameId' => $id, 'recap' => $recap, 'awards' => $awards, 'replay' => $playing,
            'start' => ($room->memories['skip'] ?? null) === $id ? null : $start];
    }

    /** @param array<string, mixed> $data */
    public function action(Room $room, RoomPlayer $player, string $action, array $data): void
    {
        abort_unless($player->room_id === $room->id && $player->connected() && $player->removed_at === null, 403);
        $memory = $room->memories ?? [];
        if ($action === 'memory_personality') {
            $choice = $data['personality'] ?? null;
            abort_unless(in_array($choice, ['classic', 'shy', 'joker', 'star'], true), 422);
            abort_if(Game::where('room_id', $room->id)->where('status', 'active')->exists(), 409);
            if ($choice === 'classic') {
                unset($memory['personalities'][$player->id]);
            } else {
                $memory['personalities'][$player->id] = $choice;
            }
            $room->update(['memories' => $memory]);

            return;
        }
        if ($action === 'memory_share') {
            $game = Game::where('room_id', $room->id)->where('status', 'active')->latest('id')->first();
            abort_unless($game && $game->type === 'drawing' && $game->id === ($data['game_id'] ?? null)
                && $game->state['number'] === ($data['round'] ?? null)
                && in_array($game->state['phase'], ['selecting', 'drawing'], true)
                && $game->state['deadline'] > app(GameEngine::class)->time(), 409);
            abort_unless($game->state['round']['artist'] === $player->id, 403);
            $memory['consent'] = ['artist' => $player->id, 'game_id' => $game->id, 'round' => $game->state['number']];
            $room->update(['memories' => $memory]);

            return;
        }
        if ($action === 'memory_revoke') {
            foreach (['consent', 'drawing'] as $key) {
                if (($memory[$key]['artist'] ?? null) === $player->id
                    && $memory[$key]['game_id'] === ($data['game_id'] ?? null)
                    && $memory[$key]['round'] === ($data['round'] ?? null)) {
                    unset($memory[$key]);
                    $room->update(['memories' => $memory]);

                    return;
                }
            }
            abort(409);
        }
        app(RoomService::class)->requireChief($room, $player);
        abort_unless(in_array($action, ['memory_skip', 'memory_replay'], true), 422);
        $game = Game::where('room_id', $room->id)->latest('id')->first(['id', 'status']);
        $ceremony = ($room->party['phase'] ?? null) === 'awards';
        abort_unless($game && $game->id === ($data['game_id'] ?? null)
            && ($ceremony || (! $room->party && $game->status === 'finished')), 409);
        if ($action === 'memory_skip') {
            $memory['skip'] = $game->id;
        } else {
            $view = $this->view($room, $player, false, ['id' => $game->id, 'phase' => 'results'], $room->players()->get());
            abort_unless(! empty($view['awards']), 409);
            if ($view['replay'] && $view['start'] !== null && now()->timestamp < $view['start'] + count($view['awards']) * 6) {
                return;
            }
            unset($memory['skip']);
            $memory['replay'] = ['game' => $game->id, 'at' => now()->timestamp];
        }
        $room->update(['memories' => $memory]);
    }

    public function forget(Room $room, ?int $playerId = null, bool $keepDrawing = false): void
    {
        $memory = $room->memories ?? [];
        if ($playerId === null) {
            // Remove only the derived facts. Keep original results and timestamps intact.
            Game::where('room_id', $room->id)->whereNotNull('state->highlights')->toBase()
                ->update(['state' => DB::raw("JSON_REMOVE(state, '$.highlights')")]);
            $keep = ['personalities' => true];
            if ($keepDrawing && ! isset($memory['drawing']['debate'])) {
                $keep['drawing'] = true;
            }
            $memory = array_intersect_key($memory, $keep);
        } else {
            unset($memory['personalities'][$playerId]);
            foreach (['drawing', 'consent'] as $key) {
                if (($memory[$key]['artist'] ?? null) === $playerId) {
                    unset($memory[$key]);
                }
            }
        }
        if ($memory !== ($room->memories ?? [])) {
            $room->update(['memories' => $memory]);
        }
    }

    public function capture(Room $room, Game $game): void
    {
        $memory = $room->memories ?? [];
        $consent = $memory['consent'] ?? null;
        $state = $game->state;
        $round = $state['round'];
        if (! $consent || $game->room_id !== $room->id || $game->type !== 'drawing'
            || $state['phase'] !== 'reveal' || $game->id !== $consent['game_id']
            || $state['number'] !== $consent['round'] || $round['artist'] !== $consent['artist']) {
            return;
        }
        unset($memory['consent']);
        if (! empty($round['canvas']) && ! empty($round['word']) && empty($round['canceled'])) {
            $keys = array_flip(['id', 'points', 'width', 'color', 'tool', 'spans', 'bonusWidth']);
            $memory['drawing'] = [...$consent, 'word' => $round['word'], 'height' => $round['canvas_height'] ?? 600,
                'party' => $room->party['id'] ?? null, 'strokes' => array_map(static fn (array $stroke) => array_intersect_key($stroke, $keys), $round['canvas'])];
        }
        $room->update(['memories' => $memory]);
    }

    public function assignDebate(Room $room, Game $game): void
    {
        $memory = $room->memories ?? [];
        if (! isset($memory['drawing'])) {
            return;
        }
        if (isset($memory['drawing']['debate']) || $memory['drawing']['party'] !== ($room->party['id'] ?? null)
            || ! $room->players()->whereKey($memory['drawing']['artist'])->whereNull('removed_at')->whereNull('left_at')->exists()) {
            unset($memory['drawing']);
        } else {
            $memory['drawing']['debate'] = $game->id;
        }
        $room->update(['memories' => $memory]);
    }

    /** @return array<string, mixed>|null */
    public function exhibit(Room $room, Game $game): ?array
    {
        $drawing = $room->memories['drawing'] ?? null;
        if ($room->id !== $game->room_id || $game->type !== 'tribunal' || $game->state['number'] !== 1
            || ($drawing['debate'] ?? null) !== $game->id || $drawing['party'] !== ($room->party['id'] ?? null)) {
            return null;
        }

        return $drawing;
    }

    public function closeDebate(Room $room, Game $game): void
    {
        $memory = $room->memories ?? [];
        if (($memory['drawing']['debate'] ?? null) === $game->id) {
            unset($memory['drawing']);
            $room->update(['memories' => $memory]);
        }
    }
}
