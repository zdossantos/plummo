<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Room;
use Illuminate\Validation\ValidationException;

class PartyProgram
{
    public const VISUAL = ['memory', 'hide', 'count', 'cups'];

    public const FORMATS = ['apero' => 3, 'grande' => 6, 'nuit' => 12];

    public const MOODS = [
        'chill' => ['drawing', 'quiz', 'chain', 'affinity'],
        'friends' => ['connection', 'confession', 'social', 'phrase', 'impostor', 'affinity'],
        'chaos' => ['impostor', 'bluff', 'chain', 'tribunal'],
        'family' => ['drawing', 'chain', 'quiz'],
        'competition' => ['quiz', 'blind_test', 'bluff', 'tribunal'],
        'bonding' => ['connection', 'confession', 'affinity', 'social', 'drawing', 'chain'],
    ];

    /** Reserve capacity, not the answers. Each game still draws from the live catalogue.
     *
     * @return array{program:list<string>,trials:list<string|null>}
     */
    public function lineup(Room $room, int $count, string $format, string $mood): array
    {
        $length = self::FORMATS[$format];
        $preferred = self::MOODS[$mood];
        $pool = $preferred;
        if ($mood !== 'family') {
            $pool = array_unique([...$preferred, 'chain', ...array_column(ContentType::cases(), 'value')]);
        }
        $remaining = [];
        foreach ($pool as $type) {
            $capacity = $this->capacity($room, $count, $this->preset($type), $mood === 'family');
            if ($capacity > 0) {
                $remaining[$type] = $capacity;
            }
        }

        $program = $trials = $used = [];
        $visuals = self::VISUAL;
        shuffle($visuals);
        for ($i = 0; $i < $length - 1; $i++) {
            $choices = array_diff(array_keys($remaining), $used);
            if (! $choices) {
                // Visual games never exhaust the catalogue, even in a new room.
                $program[] = 'mini_games';
                $trials[] = $visuals[0];
                $visuals[] = array_shift($visuals);
                $used = [];

                continue;
            }

            $matches = array_intersect($choices, $preferred);
            $options = $matches ?: $choices;
            $type = $options[array_rand($options)];
            $program[] = $type;
            $trials[] = null;
            $used[] = $type;
            if (($remaining[$type] ?? 0) <= 1) {
                unset($remaining[$type]);
            } else {
                $remaining[$type]--;
            }
        }
        $program[] = 'mini_games';

        return compact('program', 'trials');
    }

    /** @return array<string,mixed> */
    public function preset(string $type, ?string $trial = null): array
    {
        $rounds = match ($type) {
            'drawing', 'phrase', 'tribunal', 'affinity', 'confession' => 1,
            'chain' => 4,
            default => 5,
        };
        $duration = match ($type) {
            'drawing', 'phrase', 'bluff', 'chain' => 30,
            default => 15,
        };

        return GameSetup::normalize(['type' => $type, 'rounds' => $rounds, 'duration' => $duration, 'trials' => $trial === null ? self::VISUAL : [$trial], 'packs' => []]);
    }

    /** @param array<string,mixed> $settings */
    public function available(Room $room, int $count, array $settings): bool
    {
        return $this->capacity($room, $count, $settings) > 0;
    }

    /** @param array<string,mixed> $settings */
    private function capacity(Room $room, int $count, array $settings, bool $family = false): int
    {
        $type = $settings['type'];
        $min = match ($type) {
            'quiz', 'blind_test', 'mini_games' => 1,
            'drawing', 'connection' => 2,
            'impostor', 'chain' => 4,
            default => 3,
        };
        if ($count < $min) {
            return 0;
        }
        if ($type === 'mini_games') {
            return array_diff($settings['trials'], app(MiniGameScenes::class)->available($count)) === [] ? 1 : 0;
        }
        if (in_array($type, ['chain', 'confession', 'connection'], true)) {
            return 1;
        }
        if ($type === 'blind_test') {
            if (! app(RoomService::class)->audioReady($room)) {
                return 0;
            }
            try {
                app(BlindChoices::class)->ensureEnoughSongs();
            } catch (ValidationException) {
                return 0;
            }
        }
        $enum = ContentType::tryFrom($type);
        if (! $enum) {
            return 0;
        }
        $counts = app(RoomContentCatalog::class)->availability($room, $enum, $settings['packs'], $family);
        $per = match ($type) {
            'drawing' => 3 * $count,
            'tribunal', 'affinity' => $count,
            default => 1,
        };

        if ($settings['allow_repeats'] ?? false) {
            return (int) ($counts['total'] >= ($type === 'drawing' ? 3 : 1));
        }

        return intdiv($counts['unseen'], max(1, (int) ($settings['rounds'] * $per)));
    }

    /** @return list<string> */
    public function options(Room $room, int $count, string $last): array
    {
        $types = ['mini_games', 'chain', 'confession', 'connection', ...array_column(ContentType::cases(), 'value')];
        $possible = array_filter($types, fn (string $type) => $this->available($room, $count, $this->preset($type)));

        return array_values(count($possible) > 1 ? array_diff($possible, [$last]) : $possible);
    }
}
