<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Validation\ValidationException;

final class BluffGame extends WritingGame
{
    protected const ContentType TYPE = ContentType::Bluff;

    protected const int MIN_ENTRIES = 2;

    protected const int VOTE_SECONDS = 25;

    protected const int REVEAL_SECONDS = 8;

    protected function submission(string $text): string
    {
        if (app(BluffAnswers::class)->normalize($text) === '') {
            throw ValidationException::withMessages(['text' => __('rooms.bluff_empty')]);
        }

        return $text;
    }

    protected function prompt(array $payload): array
    {
        return ['question' => $payload['question'], 'truth' => $payload['answer']];
    }

    protected function entries(Game $game, array $round): array
    {
        return app(BluffAnswers::class)->build($round['truth'], $round['submitted']);
    }

    protected function awards(array $round): array
    {
        return app(BluffAnswers::class)->awards($round['entries'], $round['votes']);
    }

    protected function canVote(array $round, int $player): bool
    {
        $truth = array_find($round['entries'], fn ($entry) => $entry['correct']);

        return ! in_array($player, $truth['authors'] ?? [], true);
    }

    public function displayDuration(string $text): float
    {
        return 3;
    }

    /** @return array<string, mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen = false): array
    {
        $state = $game->state;
        $round = $state['round'];
        $phase = in_array($state['phase'], ['paused', 'resuming'], true) ? $state['previous_phase'] : $state['phase'];
        $revealed = in_array($phase, ['reveal', 'results', 'waiting'], true);
        $foundTruth = $phase !== 'writing' && $me !== null && ! $this->canVote($round, $me->id);

        return ['id' => $game->id, 'type' => 'bluff', 'settings' => $game->settings, 'exhausted' => $state['exhausted'] ?? false,
            'targetReached' => $game->status === 'finished' && $room->targetReached(),
            'phase' => $state['phase'], 'deadline' => $state['deadline'], 'scores' => $state['scores'],
            'round' => ['number' => $state['number'], 'total' => $game->settings['rounds'], 'question' => $round['question'], 'index' => $round['index'],
                'entries' => array_map(fn ($entry) => ['id' => $entry['id'], 'text' => $entry['text'], 'own' => $me !== null && in_array($me->id, $entry['authors'], true), 'correct' => $revealed ? $entry['correct'] : null, 'authors' => $revealed ? $entry['authors'] : [], 'voters' => $revealed ? array_map('intval', array_keys(array_filter($round['votes'], fn ($id) => $id === $entry['id']))) : []], $phase === 'writing' ? [] : $round['entries']),
                'awards' => $revealed ? $round['awards'] : []],
            'me' => $me === null ? null : ['eligible' => $me->eligibleForRound($state), 'draft' => $round['drafts'][$me->id] ?? '',
                'submitted' => isset($round['submitted'][$me->id]), 'foundTruth' => $foundTruth, 'canVote' => $phase === 'voting' && $me->eligibleForRound($state) && ! $foundTruth,
                'answered' => isset($round['votes'][$me->id]), 'choice' => $round['votes'][$me->id] ?? null,
                'points' => $revealed ? ($round['awards'][$me->id] ?? 0) : null]];
    }
}
