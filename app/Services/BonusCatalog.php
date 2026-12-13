<?php

namespace App\Services;

class BonusCatalog
{
    public const RIVALS = ['bomb', 'poison', 'confiscate', 'magnet', 'jackpot', 'wager', 'vampire', 'karma', 'shell', 'pickpocket', 'mine', 'breaker', 'reflect', 'sabotage', 'second_life', 'comeback', 'heist', 'circuit', 'steal', 'fifty', 'revenge', 'all_in', 'insurance', 'duel', 'bounty'];

    public const CROWN = ['heist', 'circuit', 'steal', 'confiscate', 'magnet', 'pickpocket', 'breaker', 'bounty'];

    public const SELF = ['jackpot', 'karma', 'shell', 'mine', 'reflect', 'second_life', 'comeback', 'fifty', 'revenge', 'all_in', 'insurance'];

    /** @return list<string> */
    public function kinds(string $type): array
    {
        $base = ['shield', 'boomerang', 'pinata'];

        return match ($type) {
            'quiz','mini_games' => [...$base, ...self::RIVALS],
            'blind_test' => [...$base, ...self::RIVALS, 'artist'],
            'drawing' => [...$base, 'soap', 'stamp', 'paint', 'giant', 'mirror', 'clumsy'],
            default => [],
        };
    }

    /** @return list<string> */
    public function legacyKinds(string $type): array
    {
        $common = ['shield', 'soap', 'boomerang', 'pinata', 'washer', 'lock', 'mystery', 'bubbles', 'photobomb', 'jelly', 'strike', 'leak', 'freeze', 'extension', 'watch', 'overtime', 'last_breath', 'alarm', 'borrow'];

        return match ($type) {
            'connection' => [...$common, 'bolt'],
            'chain' => array_values(array_diff($common, ['borrow'])),
            'social', 'affinity', 'impostor', 'tribunal' => [...$common, 'bolt', 'dice', 'squatter', 'curtain'],
            'mini_games','confession' => [...$common, 'bolt', 'dice', 'squatter', 'alphabet', 'curtain'],
            'bluff' => [...$common, 'bolt', 'dice', 'squatter', 'missing_word', 'alphabet', 'curtain'],
            'quiz' => [...$common, 'bolt', 'dice', 'squatter', 'missing_word', 'alphabet', 'curtain'],
            'blind_test' => [...$common, 'bolt', 'dice', 'squatter', 'artist', 'curtain', 'scratch', 'speed', 'singer'],
            'phrase' => [...$common, 'bolt', 'accent', 'sneeze', 'translator', 'advert'],
            'drawing' => [...$common, 'bolt', 'stamp', 'paint', 'giant', 'mirror', 'clumsy'],
            default => [],
        };
    }

    /** Internal disturbance score: protections and harmless gifts are zero. */
    public function disturbance(string $kind): int
    {
        return match ($kind) {
            'shield', 'soap', 'boomerang', 'pinata', 'freeze', 'extension', 'last_breath' => 0,
            'mystery', 'bubbles', 'photobomb', 'borrow' => 1,
            'squatter', 'artist', 'stamp', 'singer', 'overtime' => 2,
            'bolt', 'paint', 'jelly', 'accent', 'sneeze', 'advert', 'scratch', 'mirror' => 3,
            'dice', 'washer', 'watch', 'leak', 'alarm', 'translator', 'alphabet', 'giant', 'clumsy', 'speed' => 4,
            'lock', 'strike', 'missing_word', 'curtain' => 5,
            default => in_array($kind, self::RIVALS, true) ? 3 : throw new \InvalidArgumentException('Unknown bonus kind: '.$kind),
        };
    }

    public function defense(string $kind): bool
    {
        return in_array($kind, ['shield', 'soap', 'boomerang', 'karma', 'reflect'], true);
    }

    public function shared(string $kind): bool
    {
        return in_array($kind, ['artist', 'leak', 'freeze', 'extension', 'overtime', 'last_breath', 'borrow', 'scratch', 'speed', 'singer', 'mirror'], true);
    }

    public function duration(string $kind, int $duration): ?int
    {
        return match ($kind) {
            'shield', 'boomerang', 'accent', 'sneeze', 'translator', 'advert', 'last_breath' => null,
            'bolt' => 5,
            'dice' => 10,
            'stamp', 'paint', 'speed' => 10,
            'photobomb', 'scratch', 'singer' => 4,
            'squatter', 'artist' => 8,
            'alarm' => 12,
            default => min(20, max(8, (int) round($duration * 0.2))),
        };
    }

    public function phase(string $type): string
    {
        return match ($type) {
            'social', 'affinity', 'impostor', 'tribunal', 'bluff' => 'voting', 'phrase', 'connection' => 'writing', 'drawing' => 'drawing', default => 'answer',
        };
    }
}
