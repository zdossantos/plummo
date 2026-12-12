<?php

namespace App\Http\Controllers\Rooms;

use App\Events\RoomChanged;
use App\Models\Room;
use App\Services\PartyMemories;
use App\Services\PartyService;
use App\Services\RoomService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartyController
{
    public function __invoke(Request $request, string $code, RoomService $rooms): JsonResponse
    {
        $action = $request->validate(['action' => 'required|string|max:60'])['action'];

        return $rooms->locked($code, function (Room $room) use ($request, $action, $rooms): JsonResponse {
            $player = $rooms->requirePlayer($room, $request);
            abort_unless($player->connected(), 403);
            if (str_starts_with($action, 'memory_')) {
                app(PartyMemories::class)->action($room, $player, $action, $request->all());
            } else {
                $data = $request->validate(['id' => 'nullable|uuid', 'game_id' => 'nullable|integer', 'mode' => 'sometimes|in:express,coop', 'missions' => 'sometimes|boolean', 'finale' => 'sometimes|boolean', 'suspend_target' => 'sometimes|boolean']);
                app(PartyService::class)->action($room, $player, $action, $data);
            }
            if (config('broadcasting.default') !== 'null') {
                event(new RoomChanged($room->code));
            }

            return response()->json($rooms->state($room, $player));
        });
    }
}
