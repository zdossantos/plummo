<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ChoiceGame implements AcceptsChoice
{
    public function __construct(private GameEngine $engine) {}

    /** @param array<string, mixed> $settings */
    public function start(Room $room, array $settings): Game
    {
        $counts = app(RoomContentCatalog::class)->availability($room, ContentType::from($settings['type'] ?? 'quiz'), $settings['packs']);
        if (($settings['allow_repeats'] ?? false) ? $counts['total'] < 1 : $counts['unseen'] < $settings['rounds']) {
            throw ValidationException::withMessages(['packs' => __('rooms.contents_exhausted')]);
        }
        if ($settings['type'] === 'blind_test') {
            app(BlindChoices::class)->ensureEnoughSongs();
            if (! app(RoomService::class)->audioReady($room)) {
                throw ValidationException::withMessages(['audio' => __('rooms.blind_audio_prepare')]);
            }
        }
        $game = Game::create(['room_id' => $room->id, 'type' => $settings['type'], 'settings' => $settings, 'state' => ['scores' => [], 'number' => 0]]);
        $this->nextRound($room, $game);

        return $game;
    }

    private function nextRound(Room $room, Game $game): void
    {
        $players = $room->players()->get()->filter(fn (RoomPlayer $player) => $room->participating($player))->modelKeys();
        if ($players === []) {
            return;
        }
        try {
            [$content, $payload] = DB::transaction(function () use ($room, $game) {
                $content = app(RoomContentCatalog::class)->reveal($room, ContentType::from($game->type), $game->settings['packs'], 1, $game->settings['allow_repeats'] ?? false)->firstOrFail();
                $payload = $content->payload;
                if ($game->type === 'blind_test') {
                    $payload = [...app(BlindChoices::class)->prepare($content), 'question' => __('rooms.blind_listen'), 'audio_path' => app(GameAudio::class)->copy($game, $content)];
                }

                return [$content, $payload];
            });
        } catch (ValidationException $exception) {
            if (! isset($game->state['round'])) {
                throw $exception;
            }
            $state = $this->engine->paused($game->state);
            $state['exhausted'] = true;
            $state['manual_pause'] = true;
            $this->engine->save($game, ['state' => $state]);

            return;
        }
        app(GameAudio::class)->retire($game->state['round']['payload']['audio_path'] ?? null);
        $this->engine->save($game, [
            'state' => [
                'scores' => $game->state['scores'] + array_fill_keys($players, 0),
                'number' => $game->state['number'] + 1,
                'phase' => 'answer',
                'previous_phase' => 'answer',
                'remaining' => 0.0,
                'manual_pause' => false,
                'started_at' => $this->engine->time(),
                'deadline' => $this->engine->time() + $game->settings['duration'],
                'round' => [
                    'content_id' => $content->id,
                    'payload' => $payload,
                    'participants' => $players,
                    'answers' => [],
                    'awards' => [],
                ],
            ],
        ]);
    }

    /** @param Collection<int, RoomPlayer> $online */
    public function tick(Room $room, Game $game, Collection $online): Game
    {
        $state = $game->state;
        if ($state['phase'] === 'answer') {
            $waiting = $online->filter(fn (RoomPlayer $player) => $this->eligible($player, $state) && ! isset($state['round']['answers'][$player->id]));
            if ($state['deadline'] <= $this->engine->time() || $waiting->isEmpty()) {
                $this->finishRound($room, $game);
            }
        } elseif ($state['phase'] === 'reveal' && $state['deadline'] <= $this->engine->time()) {
            $targetReached = $room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target;
            if ($state['number'] >= $game->settings['rounds'] || $targetReached) {
                app(GameAudio::class)->retire($state['round']['payload']['audio_path'] ?? null);
                $state['phase'] = 'results';
                $this->engine->save($game, ['state' => $state, 'status' => 'finished']);
            } else {
                $this->nextRound($room, $game);
            }
        }

        return $game;
    }

    /** @param array<string,mixed> $state */
    private function eligible(RoomPlayer $player, array $state): bool
    {
        return $player->connected() && in_array($player->id, $state['round']['participants'], true)
            && ! in_array($player->id, $state['excluded'] ?? [], true);
    }

    public function answer(Room $room, RoomPlayer $player, int $gameId, int $roundNumber, int $choice): void
    {
        $game = $this->engine->tick($room);
        abort_unless($game !== null && $game->id === $gameId && $game->state['number'] === $roundNumber && $game->state['phase'] === 'answer', 409);
        abort_unless(in_array($game->type, ['quiz', 'blind_test'], true), 409);
        $state = $game->state;
        abort_unless($this->eligible($player, $state), 403);
        abort_if(isset($state['round']['answers'][$player->id]), 409);
        $state['round']['answers'][$player->id] = ['choice' => $choice, 'at' => $this->engine->time()];
        $this->engine->save($game, ['state' => $state]);
        $this->engine->tick($room);
    }

    private function finishRound(Room $room, Game $game): void
    {
        $state = $game->state;
        $correctChoice = (int) $state['round']['payload']['correct'];
        $correct = collect($game->answers())->filter(fn ($answer) => ($answer['choice'] ?? null) === $correctChoice)->sortBy('at');
        $rank = 1;
        foreach ($correct->groupBy(fn ($answer) => sprintf('%.6f', $answer['at']), true) as $tied) {
            $points = app(Scoring::class)->rapid(count($state['round']['participants']), $rank, $tied->count());
            foreach ($tied as $id => $answer) {
                $state['round']['awards'][$id] = $points;
                $state['scores'][$id] = ($state['scores'][$id] ?? 0) + $points;
                $room->players()->whereKey($id)->increment('score', $points);
            }
            $rank += $tied->count();
        }
        app(PartyService::class)->scored($room, $game, $state['round']);
        $state['phase'] = 'reveal';
        $state['deadline'] = $this->engine->time() + 3;
        $this->engine->save($game, ['state' => $state]);
    }

    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen): array
    {
        $state = $game->state;
        $round = $state['round'];
        $revealed = $state['phase'] === 'reveal' || $state['phase'] === 'results' || ($state['previous_phase'] === 'reveal' && in_array($state['phase'], ['paused', 'resuming'], true));

        return [
            'id' => $game->id,
            'settings' => $game->settings,
            'exhausted' => $state['exhausted'] ?? false,
            'targetReached' => $game->status === 'finished' && $room->point_target !== null && (int) $room->players()->max('score') >= $room->point_target,
            'type' => $game->type,
            'phase' => $state['phase'],
            'deadline' => $state['deadline'],
            'scores' => $state['scores'],
            'round' => [
                'number' => $state['number'],
                'total' => $game->settings['rounds'],
                'question' => $game->type === 'blind_test' ? __('rooms.blind_listen') : $round['payload']['question'],
                'audio' => $screen && $game->type === 'blind_test' && $game->status === 'active' ? '/rooms/'.$room->code.'/games/'.$game->id.'/rounds/'.$state['number'].'/audio' : null,
                'answers' => $revealed ? array_map(fn ($answer) => $answer['choice'], $round['answers']) : [],
                'choices' => $round['payload']['choices'],
                'correct' => $revealed ? (int) $round['payload']['correct'] : null,
                'awards' => $revealed ? $round['awards'] : [],
            ],
            'me' => $me === null ? null : [
                'eligible' => $this->eligible($me, $state),
                'answered' => isset($round['answers'][$me->id]),
                'choice' => $round['answers'][$me->id]['choice'] ?? null,
                'points' => $revealed ? ($round['awards'][$me->id] ?? 0) : null,
            ],
        ];
    }
}
