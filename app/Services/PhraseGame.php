<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Support\Str;

final class PhraseGame extends WritingGame
{
    protected function prompt(array $payload): array
    {
        return ['prompt' => $payload['prompt']];
    }

    protected function entries(Game $game, array $round): array
    {
        $entries = [];
        foreach ($round['drafts'] as $author => $suffix) {
            if (trim($suffix) !== '') {
                $entries[] = ['id' => (string) Str::uuid(), 'author' => (int) $author, 'text' => $round['prompt'].' '.app(GameBonuses::class)->phrase($game, (int) $author, $suffix)];
            }
        }
        shuffle($entries);

        return $entries;
    }

    protected function awards(array $round): array
    {
        /** @var array<string, positive-int> $votes */
        $votes = array_count_values($round['votes']);
        $awards = [];
        foreach ($round['entries'] as $entry) {
            $awards[$entry['author']] = app(Scoring::class)->votes($votes[$entry['id']] ?? 0);
        }

        return $awards;
    }

    protected function canVote(array $round, int $player): bool
    {
        return array_any($round['entries'], fn ($entry) => $entry['author'] !== $player);
    }

    public function displayDuration(string $text): float
    {
        return min(12.0, 5 + 0.05 * max(0, mb_strlen($text) - 40));
    }

    /** @return array<string, mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen = false): array
    {
        $state = $game->state;
        $round = $state['round'];
        $phase = in_array($state['phase'], ['paused', 'resuming'], true) ? $state['previous_phase'] : $state['phase'];
        $revealed = in_array($phase, ['reveal', 'results'], true);
        $entries = $phase === 'writing' ? [] : ($phase === 'presenting' ? array_slice($round['entries'], $round['index'], 1) : $round['entries']);
        $own = array_find($round['entries'], fn ($entry) => $entry['author'] === $me?->id);

        return ['id' => $game->id, 'type' => 'phrase', 'settings' => $game->settings, 'exhausted' => $state['exhausted'] ?? false,
            'targetReached' => $game->status === 'finished' && $room->targetReached(),
            'phase' => $state['phase'], 'deadline' => $state['deadline'], 'scores' => $state['scores'],
            'round' => ['number' => $state['number'], 'total' => $game->settings['rounds'], 'prompt' => $round['prompt'],
                'entries' => array_map(fn ($entry) => ['id' => $entry['id'], 'text' => $entry['text'], ...($revealed ? ['author' => $entry['author'], 'votes' => count(array_filter($round['votes'], fn ($id) => $id === $entry['id'])), 'points' => $round['awards'][$entry['author']] ?? 0] : [])], $entries),
                'awards' => $revealed ? $round['awards'] : []],
            'me' => $me === null ? null : ['eligible' => $me->eligibleForRound($state), 'draft' => $round['drafts'][$me->id] ?? '',
                'submitted' => isset($round['submitted'][$me->id]), 'ownEntry' => $own['id'] ?? null,
                'voted' => isset($round['votes'][$me->id]), 'choice' => $round['votes'][$me->id] ?? null,
                'points' => $revealed ? ($round['awards'][$me->id] ?? 0) : null]];
    }
}
