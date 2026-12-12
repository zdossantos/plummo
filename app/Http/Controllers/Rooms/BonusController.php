<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\GameBonuses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BonusController extends RoomActionController
{
    public function store(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $values = $request->validate([...self::ROUND_RULES, 'item_id' => ['required', 'string', 'max:36']]);
            app(GameBonuses::class)->use($room, $player, $values['game_id'], $values['round'], $values['item_id']);
        });
    }

    public function replace(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $values = $request->validate([...self::ROUND_RULES, 'item_id' => ['required', 'string', 'max:36'], 'replace_id' => ['present', 'nullable', 'string', 'max:36']]);
            app(GameBonuses::class)->replace($room, $player, $values['game_id'], $values['round'], $values['item_id'], $values['replace_id']);
        });
    }
}
