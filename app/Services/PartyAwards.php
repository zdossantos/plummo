<?php

namespace App\Services;

final class PartyAwards
{
    /**
     * Only the public scores, authors of successful bluffs and aggregate counts
     * survive a reveal. Never copy a round, a contribution or an individual vote.
     *
     * @param  array<int, array<string, mixed>>  $history
     * @param  array<string, mixed>  $state
     * @return array<int, array<string, mixed>>
     */
    public function record(string $type, array $history, array $state): array
    {
        $number = $state['number'] ?? 0;
        if (($state['phase'] ?? '') !== 'reveal' || ! $number || isset($history[$number]) || ($state['round']['canceled'] ?? false)) {
            return $history;
        }
        $fact = ['scores' => $state['scores'] ?? []];
        $round = $state['round'] ?? [];
        if ($type === 'bluff') {
            /** @var array<int, int|string> $votes */
            $votes = $round['votes'] ?? [];
            $counts = array_count_values($votes);
            foreach ($round['entries'] ?? [] as $entry) {
                if (! $entry['correct'] && $entry['authors'] && isset($counts[$entry['id']])) {
                    $fact['bluffs'][] = ['ids' => $entry['authors'], 'value' => $counts[$entry['id']], 'total' => array_sum($counts)];
                }
            }
        }
        if ($type === 'social') {
            // Social scores by round could identify the anonymous voters.
            $fact['scores'] = [];
            $total = array_sum($round['totals'] ?? []);
            foreach ($round['winners'] ?? [] as $id) {
                $count = $round['totals'][$id] ?? 0;
                if ($count >= 2 && $count * 2 > $total) {
                    $fact['majority'] = ['ids' => [$id], 'value' => $count, 'total' => $total];
                }
            }
        }
        $history[$number] = $fact;

        return $history;
    }

    /**
     * @param  array<int, array<int, array<string, mixed>>>  $games
     * @param  list<int>  $eligible
     * @return list<array<string, mixed>>
     */
    public function best(array $games, array $eligible): array
    {
        $best = [];
        foreach ($games as $rounds) {
            ksort($rounds, SORT_NUMERIC);
            $worst = [];
            foreach ($rounds as $fact) {
                foreach ($fact['bluffs'] ?? [] as $bluff) {
                    if (array_diff($bluff['ids'], $eligible) === []) {
                        $this->nominate($best, 'bluff', $bluff);
                    }
                }
                if (isset($fact['majority']) && array_diff($fact['majority']['ids'], $eligible) === []) {
                    $this->nominate($best, 'majority', $fact['majority']);
                }
                $scores = array_intersect_key($fact['scores'], array_flip($eligible));
                foreach ($scores as $id => $score) {
                    $rank = 1 + count(array_filter($scores, static fn ($value) => $value > $score));
                    $worst[$id] = max($rank, $worst[$id] ?? 0);
                    if ($worst[$id] > $rank) {
                        $this->nominate($best, 'climb', ['ids' => [$id], 'value' => $worst[$id] - $rank, 'total' => 0]);
                    }
                }
            }
        }

        $ordered = [];
        foreach (['majority', 'bluff', 'climb'] as $kind) {
            if (isset($best[$kind])) {
                $ordered[] = $best[$kind];
            }
        }

        return $ordered;
    }

    /**
     * @param  array<string, array<string, mixed>>  $best
     * @param  array<string, mixed>  $candidate
     */
    private function nominate(array &$best, string $kind, array $candidate): void
    {
        $old = $best[$kind] ?? null;
        $compare = $old === null ? 1 : ($kind === 'majority'
            ? $candidate['value'] * $old['total'] <=> $old['value'] * $candidate['total']
            : $candidate['value'] <=> $old['value']);
        if ($compare > 0) {
            $best[$kind] = ['kind' => $kind, ...$candidate];
        } elseif ($compare === 0) {
            $best[$kind]['ids'] = array_values(array_unique([...$best[$kind]['ids'], ...$candidate['ids']]));
        }
    }
}
