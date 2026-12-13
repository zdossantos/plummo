<?php

namespace App\Services;

class BonusDistribution
{
    /** @param array<int, int> $scores
     * @return array<string, float>
     */
    public function weights(string $type, int $id, array $scores, ?string $exclude = null): array
    {
        $catalog = app(BonusCatalog::class);
        $n = count($scores);
        $best = max([0, ...$scores]);
        $gap = $best - ($scores[$id] ?? 0);
        $behind = min(1, $gap / max(200, $best));
        $unique = count(array_keys($scores, $best, true)) === 1;
        $raw = [];
        foreach ($catalog->kinds($type) as $kind) {
            if ($kind === $exclude || ($kind === 'revenge' && ($n !== 2 || ! $gap)) ||
                ($kind === 'duel' && $n !== 2) ||
                ($kind === 'bounty' && $n < 3) ||
                ($kind === 'comeback' && ! $gap)) {
                continue;
            }
            if (in_array($kind, BonusCatalog::CROWN, true)) {
                if (! $gap || ! $unique) {
                    continue;
                }
                $raw[$kind] = (0.65 + 1.5 * $behind) / max(1, $n - 1);
            } elseif ($catalog->defense($kind)) {
                $raw[$kind] = $unique && ! $gap ? 2.4 : 1 - 0.4 * $behind;
            } else {
                $raw[$kind] = match ($kind) {
                    'second_life','comeback','revenge' => 1 + 2 * $behind,
                    'pinata' => 1.2 / max(2, $n),
                    'duel','bomb','wager' => $n === 2 ? 1.6 : 1,
                    default => 1,
                };
            }
        }
        $sum = array_sum($raw);

        return array_map(static fn ($w) => $w / $sum, $raw);
    }

    /** @param array<int, int> $scores */
    public function choose(string $type, int $id, array $scores, ?string $exclude = null, ?callable $allow = null): string
    {
        $weights = $this->weights($type, $id, $scores, $exclude);
        if ($allow) {
            $weights = array_filter($weights, $allow, ARRAY_FILTER_USE_KEY);
        }
        if ($weights === []) {
            throw new \InvalidArgumentException('No compatible bonus available.');
        }
        $ticket = random_int(1, 1000000) / 1000000 * array_sum($weights);
        foreach ($weights as $kind => $weight) {
            $ticket -= $weight;
            if ($ticket <= 0) {
                return $kind;
            }
        }

        return array_key_last($weights);
    }
}
