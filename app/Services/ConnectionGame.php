<?php

namespace App\Services;

use Illuminate\Support\Str;

final class ConnectionGame
{
    public const VARIANTS = ['telepathy', 'original', 'duo', 'unanimous'];

    /** @param array<string,mixed> $state
     * @param  list<int>  $participants
     * @return array<string,mixed>
     */
    public function prepare(array &$state, string $mode, array $participants): array
    {
        if (empty($state['prompts'])) {
            $state['prompts'] = range(1, 100);
            shuffle($state['prompts']);
        }
        if ($mode === 'mixed') {
            if (empty($state['variants'])) {
                $state['variants'] = self::VARIANTS;
                shuffle($state['variants']);
                if ($state['variants'][0] === ($state['round']['payload']['variant'] ?? null)) {
                    $state['variants'][] = array_shift($state['variants']);
                }
            }
            $mode = array_shift($state['variants']);
        }
        $teams = [];
        if ($mode === 'duo') {
            $teams = $this->teams($participants, $state['previousTeams'] ?? []);
            $state['previousTeams'] = $teams;
        }

        return ['question' => 'connection_prompt_'.array_shift($state['prompts']), 'args' => [], 'observe' => 0, 'scene' => null, 'choices' => [], 'correct' => null, 'variant' => $mode, 'teams' => $teams];
    }

    /** Prefer a new partner. For odd groups a single trio keeps everyone involved.
     * @param  list<int>  $ids
     * @param  list<list<int>>  $previous
     * @return list<list<int>>
     */
    public function teams(array $ids, array $previous): array
    {
        shuffle($ids);
        $teams = [];
        while (count($ids) > 3) {
            $first = array_shift($ids);
            $last = collect($previous)->first(fn ($group) => in_array($first, $group, true)) ?? [];
            $partner = array_values(array_diff($ids, $last))[0] ?? $ids[0];
            $teams[] = [$first, $partner];
            $ids = array_values(array_diff($ids, [$partner]));
        }
        $teams[] = $ids;

        return $teams;
    }

    public function key(string $text): string
    {
        $base = trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower(Str::ascii($text))) ?? '');
        $base = preg_replace('/^(le|la|les|un|une|des|l|the|a|an) /', '', $base) ?? '';
        $base = preg_replace('/([a-z]{3,})s\b/', '$1', $base) ?? '';

        return match ($base) {
            'bicyclette', 'bike', 'bicycle' => 'velo',
            'voiture', 'car', 'automobile' => 'auto',
            'tv', 'television' => 'tele',
            'canape', 'couch' => 'sofa',
            'phone', 'portable', 'smartphone' => 'telephone',
            'refrigerateur', 'fridge' => 'frigo',
            'football', 'soccer' => 'foot',
            default => $base,
        };
    }

    /**
     * @param  array<int,string>  $texts
     * @param  list<list<int>>  $teams
     * @return list<list<int>>
     */
    public function links(array $texts, array $teams): array
    {
        $links = [];
        $seen = [];
        foreach (array_keys($texts) as $id) {
            if (isset($seen[$id])) {
                continue;
            }
            $peers = $this->matches($id, $texts, $teams);
            if ($peers !== []) {
                $links[] = [$id, ...$peers];
                $seen += array_fill_keys($peers, true);
            }
        }

        return $links;
    }

    /**
     * @param  array<int,string>  $texts
     * @param  list<list<int>>  $teams
     * @return list<int>
     */
    public function matches(int $id, array $texts, array $teams): array
    {
        $key = $this->key($texts[$id] ?? '');
        if ($key === '') {
            return [];
        }

        $peers = $teams === [] ? array_keys($texts) : (array_find($teams, fn ($team) => in_array($id, $team, true)) ?? []);

        return array_values(array_filter($peers, fn ($peer) => $peer !== $id && $this->key($texts[$peer] ?? '') === $key));
    }

    /** @param array<int,string> $texts
     * @param  list<int>  $participants
     * @param  list<list<int>>  $teams
     * @return array<int,int>
     */
    public function awards(string $variant, array $texts, array $participants, array $teams): array
    {
        $answers = array_filter(array_map($this->key(...), $texts), fn ($text) => $text !== '');
        $counts = array_count_values($answers);
        $awards = [];
        foreach ($answers as $id => $answer) {
            $matches = $counts[$answer];
            $points = match ($variant) {
                'telepathy' => (int) round(65 * ($matches - 1) / max(1, count($participants) - 1)),
                'original' => $matches === 1 && count($answers) >= 2 ? 65 : 0,
                'unanimous' => $matches === count($participants) ? 65 : 0,
                'duo' => $this->paired($id, $teams, $answers) ? 65 : 0,
                default => throw new \InvalidArgumentException('Unknown connection variant'),
            };
            if ($points > 0) {
                $awards[$id] = $points;
            }
        }

        return $awards;
    }

    /** @param list<list<int>> $teams
     * @param  array<int,string>  $answers
     */
    private function paired(int $id, array $teams, array $answers): bool
    {
        foreach ($teams as $team) {
            if (in_array($id, $team, true)) {
                return count(array_filter($team, fn ($other) => ($answers[$other] ?? null) === $answers[$id])) > 1;
            }
        }

        return false;
    }
}
