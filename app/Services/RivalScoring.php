<?php

namespace App\Services;

final class RivalScoring
{
    private const MAX_LOSS = 40;

    private const MAX_GAIN = 100;

    /**
     * Called once after rapidAwards and before credit. Only original awards
     * determine correctness and rank, even if an earlier effect changed points.
     *
     * @param  array<string, mixed>  $state
     */
    public function settle(array &$state): void
    {
        $round = $state['round'];
        if (isset($round['author']) || ! ($state['bonuses']['enabled'] ?? true)) {
            return;
        }

        if (isset($state['number'])) {
            if (($state['bonuses']['settledRound'] ?? null) === $state['number']) {
                return;
            }
            $state['bonuses']['settledRound'] = $state['number'];
        }

        $ids = array_diff($round['participants'], $state['excluded'] ?? []);
        $scores = array_replace(array_fill_keys($ids, 0), array_intersect_key($state['scores'], array_flip($ids)));
        $base = array_intersect_key($round['awards'], $scores);
        $answered = $base + ($round['answers'] ?? []);
        $streaks = $state['bonuses']['streaks'] ?? [];
        $state['bonuses']['streaks'] = [];
        foreach ($base as $id => $points) {
            $state['bonuses']['streaks'][$id] = ($streaks[$id] ?? 0) + 1;
        }

        $effects = $state['bonuses']['rivals'] ?? [];
        $state['bonuses']['rivals'] = [];
        $awards = $round['awards'];
        // Reserve voluntary stakes before any transfer, regardless of launch order.
        if (count($base) > 1) {
            foreach ($effects as $effect) {
                if ($effect['kind'] === 'all_in' && isset($base[$effect['source']])) {
                    $awards[$effect['source']] = 30;
                }
            }
        }
        $available = $awards;
        $seen = [];
        $loss = $gain = array_fill_keys($ids, 0);

        // A transfer is limited on both sides before either balance changes.
        // Incoming transfers cannot fund another theft in the same round.
        $apply = static function (?int $from, ?int $to, int $amount) use (&$awards, &$gain, &$loss, $available, $answered, $scores): void {
            if ($from === $to || ($to !== null && ! isset($answered[$to]))) {
                return;
            }
            if ($from !== null) {
                $amount = min($amount, self::MAX_LOSS - $loss[$from], $scores[$from] + ($available[$from] ?? 0) - $loss[$from]);
            }
            if ($to !== null) {
                $amount = min($amount, self::MAX_GAIN - $gain[$to]);
            }
            if ($amount <= 0) {
                return;
            }
            if ($from !== null) {
                $loss[$from] += $amount;
                $awards[$from] = ($awards[$from] ?? 0) - $amount;
            }
            if ($to !== null) {
                $gain[$to] += $amount;
                $awards[$to] = ($awards[$to] ?? 0) + $amount;
            }
        };

        foreach ($effects as $effect) {
            ['kind' => $kind, 'source' => $source, 'target' => $target] = $effect;
            if (! isset($scores[$source]) || count($ids) < 2) {
                continue;
            }
            if ($kind === 'bounty' && $target === 0) {
                $leaders = array_keys($scores, max($scores), true);
                if (count($leaders) !== 1) {
                    continue;
                }
                $target = $leaders[0];
            }
            if (! isset($scores[$target]) || isset($seen[$kind][$target])) {
                continue;
            }
            $seen[$kind][$target] = true;
            $own = $base[$source] ?? 0;
            $other = $base[$target] ?? 0;
            $both = isset($answered[$source], $answered[$target]);

            switch ($kind) {
                case 'bomb':
                    $apply($other ? $source : $target, null, 30);
                    break;
                case 'penalty':
                    $apply($target, null, 25);
                    break;
                case 'magnet':
                    $apply($target, $source, (int) round($other * 0.3));
                    break;
                case 'jackpot':
                    if ($own && --$effect['remaining'] > 0) {
                        $state['bonuses']['rivals'][] = $effect;
                    } elseif ($own) {
                        $apply(null, $source, 100);
                    }
                    break;
                case 'wager':
                    if ($both) {
                        $apply(null, $other ? $target : $source, $other ? 15 : 30);
                    }
                    break;
                case 'vampire':
                    if ($other) {
                        $apply($target, $source, 15);
                    }
                    if (--$effect['remaining'] > 0) {
                        $state['bonuses']['rivals'][] = $effect;
                    }
                    break;
                case 'breaker':
                    $apply(null, $source, min(60, 20 * ($streaks[$target] ?? 0)));
                    break;
                case 'second_life':
                    if ($own || ! isset($answered[$source])) {
                        $state['bonuses']['rivals'][] = $effect;
                    } else {
                        $apply(null, $source, 40);
                    }
                    break;
                case 'comeback':
                    if ($own) {
                        $apply(null, $source, (int) round($own / 2));
                    } else {
                        $state['bonuses']['rivals'][] = $effect;
                    }
                    break;
                case 'heist':
                case 'duel':
                    if ($both && $own > $other) {
                        $apply($target, $source, $kind === 'heist' ? 25 : 20);
                    } elseif ($both && $kind === 'duel' && $other > $own) {
                        $apply($source, $target, 20);
                    }
                    break;
                case 'revenge':
                    if ($own && $other) {
                        foreach ([$source, $target] as $player) {
                            $difference = 65 - $available[$player];
                            if ($difference > 0) {
                                $apply(null, $player, $difference);
                            } else {
                                $apply($player, null, -$difference);
                            }
                        }
                    }
                    break;
                case 'all_in':
                    if ($own && count($base) === 1) {
                        $apply(null, $source, 130 - $own);
                    }
                    break;
                case 'insurance':
                case 'shell':
                    if ($own) {
                        $apply($source, null, $available[$source] - 65);
                    } elseif ($kind === 'insurance') {
                        $apply(null, $source, 25);
                    }
                    break;
                case 'bounty':
                    if ($base !== [] && $other && max($base) > $other) {
                        $winners = array_keys($base, max($base), true);
                        $pool = min(30, $available[$target] - $loss[$target], self::MAX_LOSS - $loss[$target]);
                        foreach ($winners as $winner) {
                            $apply($target, $winner, intdiv($pool, count($winners)));
                        }
                    }
                    break;
            }
        }

        $state['round']['awards'] = $awards;
        $state['round']['bonusDeltas'] = [];
        foreach ($awards as $id => $points) {
            $delta = $points - ($round['awards'][$id] ?? 0);
            if ($delta !== 0) {
                $state['round']['bonusDeltas'][$id] = $delta;
            }
        }
    }
}
