<?php

namespace App\Services;

final class PartyEncore
{
    public const OPTIONS = ['last', 'express', 'again', 'stop'];

    /**
     * @param  array<int,string>  $votes
     * @param  list<int>  $connected
     * @return array{totals:array<string,int>,count:int,choice:?string,winner:?string}
     */
    public static function summary(array $votes, array $connected, ?int $viewer, string $mode = 'express'): array
    {
        $votes = array_intersect_key($votes, array_flip($connected));
        $options = count($connected) >= 3 ? self::OPTIONS :
            ($mode === 'coop' && count($connected) === 2 ? ['last', 'stop'] : ['stop']);
        $votes = array_intersect($votes, $options);
        $totals = array_replace(array_fill_keys($options, 0), array_count_values($votes));
        $winner = array_key_first(array_filter($totals, static fn ($total) => $total * 2 > count($connected)));

        return ['totals' => $totals, 'count' => count($connected), 'choice' => $viewer === null ? null : ($votes[$viewer] ?? null), 'winner' => $winner];
    }
}
