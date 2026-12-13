<?php

namespace App\Services;

use Illuminate\Support\Str;

final class RivalBonuses
{
    /** @param array<string,mixed> $state
     * @param  array<int,int>  $scores
     */
    public function target(string $kind, int $id, array $state, array $scores): ?int
    {
        $b = $state['bonuses'];
        if (count($scores) < 2 || isset($state['round']['answers'][$id]) || isset($state['round']['author'])) {
            return null;
        }

        $target = $id;
        if (in_array($kind, BonusCatalog::CROWN, true)) {
            $leaders = array_keys($scores, max($scores), true);
            if (count($leaders) !== 1 || $leaders[0] === $id || isset($b['crown']) || ($b['immune'] ?? null) === $leaders[0]) {
                return null;
            }
            $target = $leaders[0];
            if (in_array($kind, ['steal', 'confiscate'], true) && ! $this->loot($b, $target)) {
                return null;
            }
            if ($kind === 'breaker' && empty($b['streaks'][$target])) {
                return null;
            }
            if ($kind === 'circuit' && in_array($target, $b['used'], true)) {
                return null;
            }
        } elseif (! in_array($kind, BonusCatalog::SELF, true) || $kind === 'revenge') {
            // Stable clockwise pairing spreads ordinary attacks around the table.
            $ids = array_keys($scores);
            $target = $ids[(array_search($id, $ids, true) + 1) % count($ids)];
        }
        if ($kind === 'fifty' && (isset($b['eliminated'][$id]) || count($state['round']['payload']['choices'] ?? []) < 3)) {
            return null;
        }
        if (in_array($kind, ['duel', 'revenge'], true) && count($scores) !== 2) {
            return null;
        }
        if ($kind === 'bounty' && count($scores) < 3) {
            return null;
        }
        if (isset($b['traps'][$kind][$target])) {
            return null;
        }
        foreach ($b['rivals'] ?? [] as $effect) {
            if ($effect['target'] === $target && $effect['kind'] === $kind) {
                return null;
            }
        }

        return $target;
    }

    /** @param array<string,mixed> $b */
    public function record(array &$b, string $kind, int $source, int $target): void
    {
        $b['rivals'][] = compact('kind', 'source', 'target') + ['remaining' => in_array($kind, ['jackpot', 'vampire'], true) ? 3 : 1];
    }

    /** @param array<string,mixed> $b
     * @return list<int> */
    private function loot(array $b, int $id): array
    {
        return array_keys(array_filter($b['inventory'][$id] ?? [], fn ($item) => ! app(BonusCatalog::class)->defense($item['kind'])));
    }

    /** @param array<string,mixed> $b
     * @return array<string,mixed>|null */
    public function take(array &$b, int $id): ?array
    {
        $keys = $this->loot($b, $id);
        if (! $keys) {
            return null;
        }
        $item = array_splice($b['inventory'][$id], $keys[array_rand($keys)], 1)[0];
        if (isset($b['pending'][$id])) {
            $b['inventory'][$id][] = $b['pending'][$id];
            unset($b['pending'][$id]);
        }

        return $item;
    }

    /** @param array<string,mixed> $b
     * @param array<string,mixed> $item */
    public function grant(array &$b, int $id, array $item): void
    {
        $b['inventory'][$id] ??= [];
        if (count($b['inventory'][$id]) < 2) {
            $b['inventory'][$id][] = $item;
        } else {
            $b['pending'][$id] = $item;
        }
        $b['receipts'][] = ['id' => $item['id'], 'kind' => $item['kind'], 'recipientId' => $id, 'at' => app(GameEngine::class)->time()];
    }

    /** @param array<string,mixed> $b */
    public function react(array &$b, string $kind, int $actor): void
    {
        $b['launches'][] = ['id' => (string) Str::uuid(), 'kind' => $kind, 'actorId' => $actor, 'at' => app(GameEngine::class)->time(), 'reaction' => true];
    }

    /** @param array<string,mixed> $b
     * @param array<string,mixed> $state */
    public function apply(array &$b, array $state, string $kind, int $source, int $target): void
    {
        switch ($kind) {
            case 'confiscate':
            case 'steal':
                $item = $this->take($b, $target);
                if ($kind === 'steal' && $item) {
                    $this->grant($b, $source, $item);
                }
                break;
            case 'fifty':
                $payload = $state['round']['payload'];
                $wrong = array_diff(array_keys($payload['choices']), [$payload['correct']]);
                shuffle($wrong);
                $b['eliminated'][$source] = array_slice($wrong, 1);
                break;
            case 'poison':
            case 'pickpocket':
            case 'mine':
            case 'sabotage':
            case 'karma':
            case 'reflect':
                $b['traps'][$kind][$target] = $source;
                break;
            case 'circuit':
                $b['circuit'][$target] = true;
                break;
            default:
                $this->record($b, $kind, $source, $target);
        }
    }
}
