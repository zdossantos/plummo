<?php

namespace App\Services;

use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class GameSetup
{
    /** @return array<string, list<string>> */
    public static function rules(Request $request, bool $launch): array
    {
        $type = $request->input('type');
        $tours = in_array($type, ['drawing', 'phrase', 'tribunal', 'affinity'], true);

        return [
            'type' => ['required', 'in:'.implode(',', GameModes::types())],
            'packs' => ['exclude_if:type,mini_games', 'present', 'array', 'max:3'],
            'packs.*' => ['integer', 'distinct', 'exists:packs,id'],
            'variant' => ['exclude_unless:type,connection', 'sometimes', 'in:mixed,'.implode(',', ConnectionGame::VARIANTS)],
            'intimacy' => ['exclude_unless:type,confession', 'sometimes', 'in:light,bold'],
            'rounds' => $type === 'confession' ? ['required', 'integer', 'in:1'] : ($type === 'chain' ? ['required', 'integer', 'in:4'] : ['required', 'integer', $tours ? 'min:1' : 'min:5', $tours ? 'max:5' : 'max:30']),
            'duration' => $type === 'chain' ? ['required', 'integer', 'in:30'] : ['required', 'integer', in_array($type, ['drawing', 'phrase', 'bluff'], true) ? 'min:30' : 'min:10', in_array($type, ['mini_games', 'confession', 'connection', 'tribunal', 'social', 'affinity', 'impostor'], true) ? 'max:60' : 'max:150'],
            'trials' => ['exclude_unless:type,mini_games', $launch ? 'required_if:type,mini_games' : 'present', 'array', $launch ? 'min:1' : 'min:0', 'max:5'],
            'trials.*' => ['string', 'distinct', 'in:'.implode(',', MiniGameScenes::TRIALS)],
            'allow_repeats' => ['sometimes', 'boolean'],
            'bonuses' => ['sometimes', 'boolean'],
        ];
    }

    /** @param array<string, mixed> $settings
     * @return array<string, mixed>
     */
    public static function normalize(array $settings): array
    {
        if ($settings['type'] === 'connection') {
            return ['type' => 'connection', 'packs' => [], 'allow_repeats' => false, 'rounds' => (int) $settings['rounds'], 'duration' => (int) $settings['duration'], 'variant' => $settings['variant'] ?? 'mixed', 'bonuses' => (bool) ($settings['bonuses'] ?? false)];
        }
        if ($settings['type'] === 'confession') {
            return ['type' => 'confession', 'packs' => [], 'allow_repeats' => false, 'rounds' => 1, 'duration' => (int) $settings['duration'], 'intimacy' => $settings['intimacy'] ?? 'light', 'bonuses' => (bool) ($settings['bonuses'] ?? false)];
        }
        $selection = $settings['type'] === 'mini_games' ? 'trials' : 'packs';
        $items = $settings[$selection] ?? [];
        if ($selection === 'packs') {
            $items = array_map(intval(...), $items);
        }
        sort($items);
        $defaultBonuses = app(BonusCatalog::class)->kinds($settings['type']) !== []
            && ($selection !== 'trials' || array_diff($items, ['author']) !== []);

        return ['type' => $settings['type'], $selection => $items, 'rounds' => (int) $settings['rounds'], 'duration' => (int) $settings['duration'], 'allow_repeats' => $selection === 'packs' && (bool) ($settings['allow_repeats'] ?? false), 'bonuses' => (bool) ($settings['bonuses'] ?? $defaultBonuses)];
    }

    /** @param array<string, mixed> $settings */
    public function configure(Room $room, array $settings): void
    {
        if ($room->game_setup != $settings) {
            $this->reset($room);
            $room->update(['game_setup' => $settings]);
        }
    }

    public function reset(Room $room): void
    {
        $room->players()->update(['ready_revision' => null]);
        $room->update(['setup_revision' => $room->setup_revision + 1]);
    }

    /** @param array<string, mixed> $settings */
    public function requireReady(Room $room, array $settings): void
    {
        $players = $room->connectedPlayers();
        $chiefId = app(RoomService::class)->chiefId($room);
        if ($room->game_setup != self::normalize($settings) || $players->isEmpty() || $players->contains(fn (RoomPlayer $player) => $player->id !== $chiefId && $player->ready_revision !== $room->setup_revision)) {
            throw ValidationException::withMessages(['ready' => __('rooms.ready_required')]);
        }
    }
}
