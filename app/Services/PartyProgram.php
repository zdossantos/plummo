<?php

namespace App\Services;

use App\Enums\ContentType;
use App\Models\Room;
use Illuminate\Validation\ValidationException;

class PartyProgram
{
    public const VISUAL = ['memory', 'hide', 'count', 'cups'];

    /** @return array<string,mixed> */
    public function preset(string $type, ?string $trial = null): array
    {
        $rounds = match ($type) {
            'drawing', 'phrase', 'tribunal', 'affinity' => 1,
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
        $type = $settings['type'];
        $min = match ($type) {
            'quiz', 'blind_test', 'mini_games' => 1,
            'drawing' => 2,
            'impostor', 'chain' => 4,
            default => 3,
        };
        if ($count < $min) {
            return false;
        }
        if ($type === 'mini_games') {
            return array_diff($settings['trials'], app(MiniGameScenes::class)->available($count)) === [];
        }
        if ($type === 'chain') {
            return true;
        }
        if ($type === 'blind_test') {
            if (! app(RoomService::class)->audioReady($room)) {
                return false;
            }
            try {
                app(BlindChoices::class)->ensureEnoughSongs();
            } catch (ValidationException) {
                return false;
            }
        }
        $enum = ContentType::tryFrom($type);
        if (! $enum) {
            return false;
        }
        $counts = app(RoomContentCatalog::class)->availability($room, $enum, $settings['packs']);
        $per = match ($type) {
            'drawing' => 3 * $count,
            'tribunal', 'affinity' => $count,
            default => 1,
        };

        return ($settings['allow_repeats'] ?? false) ? $counts['total'] >= ($type === 'drawing' ? 3 : 1) : $counts['unseen'] >= $settings['rounds'] * $per;
    }

    /** @return list<string> */
    public function options(Room $room, int $count, string $last): array
    {
        $types = ['mini_games', 'chain', ...array_column(ContentType::cases(), 'value')];
        $possible = array_filter($types, fn (string $type) => $this->available($room, $count, $this->preset($type)));

        return array_values(count($possible) > 1 ? array_diff($possible, [$last]) : $possible);
    }
}
