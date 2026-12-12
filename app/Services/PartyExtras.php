<?php

namespace App\Services;

use App\Models\Room;
use App\Models\RoomPlayer;

final class PartyExtras
{
    /** @param array<string,mixed> $p
     * @param array<int,int> $scores */
    public function start(array &$p, array $scores): void
    {
        if (! isset($p['format'])) {
            return;
        }
        $p['startScores'] = $scores;
        unset($p['event'], $p['spotlight'], $p['outcome']);
    }

    /** @param array<string,mixed> $p
     * @param array<int,int> $scores */
    public function finish(array &$p, array $scores): void
    {
        if (! isset($p['startScores'])) {
            return;
        }
        $gains = [];
        foreach (array_intersect_key($scores, $p['startScores']) as $id => $score) {
            $gains[$id] = $score - $p['startScores'][$id];
        }
        $before = $p['startScores'];
        unset($p['startScores']);
        $best = max([0, ...array_values($gains)]);
        $winners = $best > 0 ? array_keys($gains, $best, true) : [];
        foreach ($winners as $id) {
            $p['ledger'][$id] = ($p['ledger'][$id] ?? 0) + 1;
        }
        if (count($winners) === 2 && count($gains) > 2) {
            sort($winners);
            $key = implode('-', $winners);
            $p['pairs'][$key] = ($p['pairs'][$key] ?? 0) + 1;
            if ($p['pairs'][$key] > 1) {
                $p['tandem'] = $winners;
            }
        }
        if (isset($p['picks'])) {
            $p['outcome'] = $winners;
            foreach (array_intersect_key($p['picks'], $gains) as $voter => $pick) {
                if (in_array($pick, $winners, true)) {
                    $p['oracle'][$voter] = ($p['oracle'][$voter] ?? 0) + 1;
                }
            }
            unset($p['picks']);
        }
        if ($p['phase'] !== 'break') {
            return;
        }
        $step = $p['step'];
        $last = count($p['program']) - 2;
        $p['event'] = null;
        $limit = match ($p['mood']) {
            'chill', 'competition' => 1,
            'chaos' => 3,
            default => 2,
        };
        if (($step === $last || ($step % 3 === 1 && $last - $step > 1)) && $p['program'][$step + 1] !== 'chain') {
            $p['event'] = 'oracle';
            $p['picks'] = [];
        } elseif ($step % 3 === 0 && ! isset($p['outcome']) && count($p['duelKinds'] ?? []) < ($p['mood'] === 'chaos' ? 3 : 2)) {
            (new PartyDuel)->schedule($p, $before, $scores);
        }
        if (! isset($p['duel']) && ! $p['event'] && $step % 2 === 0 && count($p['usedCues'] ?? []) < $limit) {
            $pool = match ($p['mood']) {
                'family' => ['penguins', 'orchestra', 'statue', 'smile'],
                'bonding' => ['smile', 'toast', 'twins', 'orchestra'],
                default => ['statue', 'orchestra', 'smile', 'toast', 'twins', 'penguins', 'slow', 'robot'],
            };
            $pool = array_diff($pool, $p['usedCues'] ?? []);
            $p['event'] = $p['usedCues'][] = $pool[array_rand($pool)];
            if ($gains) {
                $least = array_diff_key($gains, array_flip($p['hosts'] ?? [])) ?: $gains;
                $p['spotlight'] = $p['hosts'][] = array_rand($least);
            }
        }
    }

    /** @param array<string,mixed> $p
     * @param list<int> $connected */
    public function project(array &$p, ?int $viewer, array $connected): void
    {
        (new PartyDuel)->project($p, $viewer, $connected);
        if (! isset($p['format'])) {
            return;
        }
        $allowed = array_flip($connected);
        $p['pick'] = $p['phase'] === 'break' && $viewer !== null ? ($p['picks'][$viewer] ?? null) : null;
        $p['stars'] = array_intersect_key($p['ledger'] ?? [], $allowed);
        $p['oracle'] = array_intersect_key($p['oracle'] ?? [], $allowed);
        if (isset($p['outcome'])) {
            $p['outcome'] = array_values(array_intersect($p['outcome'], $connected));
        }
        if (isset($p['spotlight']) && ! isset($allowed[$p['spotlight']])) {
            unset($p['spotlight']);
        }
        $halfway = $p['phase'] === 'break' && isset($p['interlude']) && ($p['step'] + 1) * 2 === count($p['program']);
        if ($halfway || ! empty($p['event'])) {
            unset($p['interlude']);
        }
        if (isset($p['tandem']) && ($p['phase'] !== 'awards' || array_diff($p['tandem'], $connected))) {
            unset($p['tandem']);
        }
        unset($p['pairs'], $p['picks'],$p['ledger'],$p['startScores'],$p['hosts'],$p['usedCues']);
    }

    public function predict(Room $room, RoomPlayer $player, string $party, int $game, int $pick, float $now): void
    {
        $p = $room->party;
        abort_unless($p && $p['id'] === $party && $p['phase'] === 'break' && ($p['event'] ?? null) === 'oracle' && $p['deadline'] > $now && end($p['game_ids']) === $game, 409);
        abort_unless(isset($p['baseline'][$player->id],$p['baseline'][$pick]) && ! isset($p['picks'][$player->id]), 409);
        abort_unless($room->players()->find($pick)?->connected(), 409);
        $p['picks'][$player->id] = $pick;
        $room->update(['party' => $p]);
    }
}
