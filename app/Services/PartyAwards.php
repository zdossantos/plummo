<?php

namespace App\Services;

final class PartyAwards
{
    /**
     * Count public mini-game podiums. A missing result breaks a streak.
     *
     * @param  array<int,array<int,int>>  $games
     * @param  list<int>  $eligible
     * @return array{wins:int,seconds:int,streak:int,title:string}
     */
    public function personal(array $games, array $eligible, int $viewer): array
    {
        $wins = $seconds = $streak = $run = 0;
        $allowed = array_flip($eligible);
        $lateWin = false;
        $roster = null;
        $losses = 0;
        foreach ($games as $podium) {
            $scores = array_intersect_key($podium, $allowed);
            ksort($scores);
            $roster ??= array_keys($scores);
            $valid = count($scores) >= 2 && isset($scores[$viewer]) && max($scores) > 0;
            if (! $valid || $roster !== array_keys($scores)) {
                $losses = -1;
            } elseif ($wins === 0 && $losses >= 0 && $scores[$viewer] < max($scores)) {
                $losses++;
            }
            if (! $valid || $scores[$viewer] <= 0) {
                $run = 0;

                continue;
            }
            $rank = 1 + count(array_filter($scores, static fn ($score) => $score > $scores[$viewer]));
            if ($rank === 1) {
                if ($wins === 0) {
                    $lateWin = $losses >= 2;
                }
                $wins++;
                $streak = max($streak, ++$run);
            } else {
                $run = 0;
                if ($rank === 2) {
                    $seconds++;
                }
            }
        }
        $title = match (true) {
            $lateWin => 'diesel',
            $streak >= 2 => 'streak',
            $seconds >= 2 => 'silver',
            $wins > 0 => 'winner',
            default => 'team',
        };

        return compact('wins', 'seconds', 'streak', 'title');
    }

    /**
     * @param  array<string,mixed>  $public
     * @param  list<int>  $connected
     * @return list<string>
     */
    public function distinctions(array $public, array $connected, int $viewer): array
    {
        if (! in_array($viewer, $connected, true)) {
            return [];
        }
        $titles = [];
        if (($public['duelStars'][$viewer] ?? 0) >= 2) {
            $titles[] = 'star';
        }
        foreach (['tandem' => 'tandem', 'rivals' => 'rival'] as $key => $title) {
            $pair = $public[$key] ?? [];
            if (count(array_unique($pair)) === 2 && in_array($viewer, $pair, true) && ! array_diff($pair, $connected)) {
                $titles[] = $title;
            }
        }
        $oracle = array_intersect_key($public['oracle'] ?? [], array_flip($connected));
        if ($oracle && ($oracle[$viewer] ?? 0) > 0 && $oracle[$viewer] === max($oracle)) {
            $titles[] = 'oracle';
        }

        return $titles;
    }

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
     * @return array{games: int, rounds: int, leadChanges: int, duel: array{ids: list<int>, changes: int}|null}|null
     */
    public function recap(array $games, array $eligible): ?array
    {
        $games = array_filter($games);
        if (! $games) {
            return null;
        }
        $roundCount = $changes = 0;
        $duel = null;
        $allowed = array_flip($eligible);
        foreach ($games as $rounds) {
            ksort($rounds, SORT_NUMERIC);
            $roundCount += count($rounds);
            $previousPair = $roster = [];
            $swaps = 0;
            $last = null;
            foreach ($rounds as $fact) {
                $scores = array_intersect_key($fact['scores'], $allowed);
                ksort($scores, SORT_NUMERIC);
                $ids = array_keys($scores);
                $leaders = count($scores) > 1 ? array_keys($scores, max($scores)) : [];
                $leader = count($leaders) === 1 ? (int) $leaders[0] : null;
                if ($ids === $roster && $last !== null && $leader !== null && $last !== $leader) {
                    $changes++;
                    $pair = [min($last, $leader), max($last, $leader)];
                    $swaps = $pair === $previousPair ? $swaps + 1 : 1;
                    $previousPair = $pair;
                    if ($swaps > ($duel['changes'] ?? 1)) {
                        $duel = ['ids' => $pair, 'changes' => $swaps];
                    }
                } elseif ($ids !== $roster || $leader === null) {
                    $previousPair = [];
                }
                $last = $leader;
                $roster = $ids;
            }
        }

        return ['games' => count($games), 'rounds' => $roundCount, 'leadChanges' => $changes, 'duel' => $duel];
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
