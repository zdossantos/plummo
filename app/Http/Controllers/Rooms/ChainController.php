<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\ChainGame;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ChainController extends RoomActionController
{
    public function __invoke(Request $request, string $code, ChainGame $chains): JsonResponse
    {
        $data = $request->validate(['game_id' => 'required|integer', 'round' => 'required|integer|between:1,4', 'text' => 'nullable|string|max:120', 'strokes' => 'nullable|array|max:100']);

        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($chains, $data): void {
            $chains->submit($room, $player, $data);
        });
    }
}
