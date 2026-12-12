<?php

namespace App\Services;

final class PartyPace
{
    /** @param list<string> $options
     * @param list<string> $recent Newest first.
     * @return list<string> */
    public static function pool(array $options, array $recent, bool $long): array
    {
        $fresh = array_values(array_diff($options, $recent)) ?: $options;
        $creative = ['drawing', 'phrase', 'chain', 'connection'];
        $preferred = match (true) {
            $long => ['mini_games'],
            count(array_intersect($recent, ['quiz', 'blind_test', 'bluff'])) >= 2 => $creative,
            count(array_intersect($recent, $creative)) >= 2 => ['mini_games', 'blind_test'],
            default => [],
        };

        return array_values(array_intersect($fresh, $preferred)) ?: $fresh;
    }
}
