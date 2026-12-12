<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Services\ChainGame;
use App\Services\RoomService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ChainController
{
    public function __invoke(Request $request, string $code, RoomService $rooms, ChainGame $chains): JsonResponse
    {
        $data = $request->validate(['game_id' => 'required|integer', 'round' => 'required|integer|between:1,4', 'text' => 'nullable|string|max:120', 'strokes' => 'nullable|array|max:100']);

        return $rooms->locked($code, function (Room $room) use ($rooms, $chains, $data, $request): JsonResponse {
            $player = $rooms->requirePlayer($room, $request);
            $chains->submit($room, $player, $data);

            return response()->json($rooms->state($room, $player));
        });
    }
}
