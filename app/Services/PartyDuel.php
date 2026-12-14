<?php

namespace App\Services;

/** Optional interlude. Never changes the room score or bonus inventory. */
final class PartyDuel
{
    public const KINDS = ['math', 'reflex', 'focus', 'memory', 'odd', 'bluff'];

    public const INTRO = 7;

    /**
     * @param  array<string,mixed>  $p
     * @param  array<int,int>  $before
     * @param  array<int,int>  $after
     */
    public function schedule(array &$p, array $before, array $after): void
    {
        $ids = array_keys(array_intersect_key($before, $after, $p['baseline'] ?? []));
        if (count($ids) < 3 || in_array($p['mood'], ['chill', 'family'], true)) {
            return;
        }
        sort($ids);
        $best = null;
        $pair = [];
        foreach ($ids as $i => $a) {
            foreach (array_slice($ids, $i + 1) as $b) {
                $base = $p['baseline'][$a] - $p['baseline'][$b];
                $old = $before[$a] - $before[$b] - $base;
                $gap = $after[$a] - $after[$b] - $base;
                $cross = $old * $gap < 0;
                $weight = [$cross, abs($gap) <= 65, -abs($gap), $after[$a] - $p['baseline'][$a]];
                if ($best === null || $weight > $best) {
                    $best = $weight;
                    $pair = [$a, $b];
                }
            }
        }
        $competitive = in_array($p['mood'], ['chaos', 'competition'], true);
        if (! $competitive && (! $p['step'] || ! ($best[0] || $best[1]))) {
            return;
        }
        $pool = array_diff(self::KINDS, $p['duelKinds'] ?? []);
        $kind = $p['duelKinds'][] = $pool[array_rand($pool)];
        $p['rivals'] = $pair;
        $twists = $kind === 'bluff' ? ['double', 'agent', 'bank'] : ['silent', 'fusion', 'double', 'agent', 'bank', 'gift', 'crowd', 'chaos'];
        $pool = array_diff($twists, $p['duelTwists'] ?? []) ?: $twists;
        $twist = $p['duelTwists'][] = $pool[array_rand($pool)];
        if ($twist === 'crowd') {
            usort($ids, fn ($a, $b) => ($after[$b] - $p['baseline'][$b]) <=> ($after[$a] - $p['baseline'][$a]));
            $pair = $ids;
        }
        $reason = $twist === 'crowd' ? 'leader' : ($best[0] ? 'cross' : ($best[1] ? 'close' : 'challenge'));
        $this->begin($p, $ids, $kind, $pair, $twist, $reason);
    }

    /**
     * @param  array<string,mixed>  $p
     * @param  list<int>  $ids
     * @param  list<int>  $pair
     */
    public function begin(array &$p, array $ids, string $kind, array $pair, string $twist = 'classic', string $reason = 'direct'): void
    {
        $p['duel'] = compact('kind', 'twist', 'pair', 'reason') + [
            'stage' => 'predict', 'players' => $ids, 'picks' => [], 'answers' => [],
        ];
        if ($kind === 'memory') {
            $p['duel']['sequence'] = array_map(fn () => random_int(1, 4), range(1, 5));
        }
        if ($kind === 'bluff') {
            $p['duel']['solution'] = random_int(0, 1);
        }
        if ($twist === 'agent') {
            $bench = array_diff($ids, $pair);
            $p['duel']['agent'] = $bench[array_rand($bench)];
        }
    }

    /** @param array<string,mixed> $p */
    public function beginSeriesRound(array &$p, float $now): void
    {
        $played = $p['duelKinds'] ?? [];
        // Both rivals must get a turn. Reflex and focus share the same buzzer.
        $buzzers = ['reflex', 'focus'];
        $pool = array_diff(self::KINDS, ['bluff'], $played, array_intersect($played, $buzzers) ? $buzzers : []);
        $kind = $p['duelKinds'][] = $pool[array_rand($pool)];
        $this->begin($p, $p['rivals'], $kind, $p['rivals']);
        $p['duel']['round'] = count($p['duelKinds']);
        $p['deadline'] = $now + ($kind === 'memory' ? 6 : 4);
    }

    /** @param array<string,mixed> $p */
    public function submit(array &$p, int $id, string $stage, int $choice, float $now): void
    {
        $d = &$p['duel'];
        abort_unless($d && $d['stage'] === $stage && in_array($id, $d['players'], true), 409);
        $playing = in_array($id, $d['pair'], true);
        if ($stage === 'predict') {
            abort_if($playing || isset($d['picks'][$id]) || (! in_array($choice, $d['pair'], true) && ! ($d['twist'] === 'bank' && $choice === 0)), 409);
            $d['picks'][$id] = $choice;

            return;
        }
        abort_unless($stage === 'play' && $playing && ! isset($d['answers'][$id])
            && isset($d['options'][$choice]) && ($d['kind'] !== 'bluff' || $id === $d['pair'][1]), 409);
        $d['answers'][$id] = ['choice' => $choice, 'time' => $now];
        if ($d['kind'] === 'bluff' || count($d['answers']) === count($d['pair'])) {
            $p['deadline'] = $now;
        }
    }

    /**
     * @param  array<string,mixed>  $p
     * @param  list<int>  $connected
     */
    public function advance(array &$p, array $connected, float $now): bool
    {
        $d = &$p['duel'];
        $missing = array_diff($d['pair'], $connected);
        if (! $missing && $d['stage'] === 'result' && ($d['finished'] ?? true) === false) {
            $this->beginSeriesRound($p, $now);

            return true;
        }
        if ($missing || $d['stage'] === 'result') {
            unset($p['duel']);

            return false;
        }
        if ($d['stage'] === 'predict') {
            $d['stage'] = 'play';
            $p['deadline'] = $now + ($d['twist'] === 'chaos' ? 7 : 9);
            $this->challenge($d, $now);
        } else {
            $d['stage'] = 'result';
            $p['deadline'] = $now + 4;
            $d['winners'] = $this->winners($d);
            foreach ($d['winners'] as $winner) {
                $recipient = $d['twist'] === 'gift' ? current(array_diff($d['pair'], [$winner])) : $winner;
                $p['duelStars'][$recipient] = ($p['duelStars'][$recipient] ?? 0) + 1;
            }
            if (isset($d['round'])) {
                [$a, $b] = $d['pair'];
                $left = $p['duelStars'][$a] ?? 0;
                $right = $p['duelStars'][$b] ?? 0;
                $d['finished'] = $d['round'] >= 3 || max($left, $right) >= 2;
                if ($d['finished']) {
                    $d['champion'] = $left === $right ? null : ($left > $right ? $a : $b);
                    $p['deadline'] = $now + 6;
                }
            }
            foreach (array_intersect_key($d['picks'], array_flip($connected)) as $voter => $pick) {
                $hit = in_array($pick, $d['winners'], true);
                if ($d['twist'] === 'bank' && $d['winners']) {
                    $p['oracle'][$voter] = ($p['oracle'][$voter] ?? 0) + ($pick === 0 ? 1 : ($hit ? 2 : 0));

                    continue;
                }
                if (($d['agent'] ?? null) === $voter && count($d['winners']) === 1) {
                    $hit = ! $hit;
                }
                $change = $hit ? ($d['twist'] === 'double' ? 2 : 1)
                    : ($d['twist'] === 'double' && $d['winners'] ? -1 : 0);
                if ($change) {
                    $p['oracle'][$voter] = max(0, ($p['oracle'][$voter] ?? 0) + $change);
                }
            }
        }

        return true;
    }

    /** @param array<string,mixed> $d */
    private function challenge(array &$d, float $now): void
    {
        switch ($d['kind']) {
            case 'math':
                $a = random_int(8, 39);
                $b = random_int(7, 26);
                $sum = $a + $b;
                $d['prompt'] = "$a + $b";
                $d['options'] = [$sum, $sum + 1, $sum - 2, $sum + 3];
                shuffle($d['options']);
                $d['solution'] = array_search($sum, $d['options'], true);
                break;
            case 'memory':
                $d['prompt'] = random_int(1, 5);
                $d['options'] = [1, 2, 3, 4];
                $d['solution'] = $d['sequence'][$d['prompt'] - 1] - 1;
                break;
            case 'odd':
                $d['solution'] = random_int(0, 3);
                $base = random_int(0, 4);
                $pattern = fn (int $i) => str_repeat('●', $i).'○'.str_repeat('●', 4 - $i);
                $d['options'] = array_fill(0, 4, $pattern($base));
                $d['options'][$d['solution']] = $pattern(($base + random_int(1, 4)) % 5);
                break;
            case 'bluff':
                $d['options'] = [1, 2];
                break;
            default:
                $d['options'] = ['GO'];
                $d['solution'] = 0;
                $d['go'] = $now + ($d['kind'] === 'focus' ? random_int(35, 55) / 10 : 2.5);
        }
    }

    /**
     * @param  array<string,mixed>  $d
     * @return list<int>
     */
    private function winners(array $d): array
    {
        if ($d['kind'] === 'bluff') {
            [$liar, $guesser] = $d['pair'];
            $answer = $d['answers'][$guesser]['choice'] ?? null;

            return $answer === null ? [] : [$answer === $d['solution'] ? $guesser : $liar];
        }
        $times = [];
        foreach ($d['answers'] as $id => $answer) {
            if ($answer['choice'] === $d['solution'] && $answer['time'] >= ($d['go'] ?? 0)) {
                $times[$id] = $answer['time'];
            }
        }
        if ($d['twist'] === 'fusion') {
            return count($times) === 2 ? $d['pair'] : [];
        }
        $first = $times ? array_keys($times, min($times), true) : [];
        if ($d['twist'] === 'crowd' && array_diff($first, [$d['pair'][0]])) {
            return array_values(array_unique([...$first, ...array_slice($d['pair'], 1)]));
        }

        return $first;
    }

    /**
     * @param  array<string,mixed>  $p
     * @param  list<int>  $connected
     */
    public function project(array &$p, ?int $viewer, array $connected): void
    {
        unset($p['duelKinds'], $p['duelTwists']);
        if (isset($p['rivals']) && array_diff($p['rivals'], $connected)) {
            unset($p['rivals']);
        }
        if (isset($p['duelStars'])) {
            $p['duelStars'] = array_intersect_key($p['duelStars'], array_flip($connected));
        }
        if (! isset($p['duel'])) {
            return;
        }
        unset($p['interlude']);
        $d = &$p['duel'];
        if (array_diff($d['pair'], $connected)) {
            unset($p['duel']);

            return;
        }
        $d['agentRole'] = isset($d['agent']) && $viewer === $d['agent'];
        $d['eligible'] = in_array($viewer, $d['players'], true);
        $d['mine'] = $d['stage'] === 'predict' ? ($d['picks'][$viewer] ?? null) : ($d['answers'][$viewer]['choice'] ?? null);
        unset($d['players'], $d['picks'], $d['answers'], $d['agent']);
        if ($d['stage'] === 'play') {
            unset($d['sequence']);
        }
        if ($d['stage'] !== 'result' && ! ($d['kind'] === 'bluff' && $viewer === $d['pair'][0])) {
            unset($d['solution']);
        }
    }
}
