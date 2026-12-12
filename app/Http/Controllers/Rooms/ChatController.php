<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\RoomChat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends RoomActionController
{
    public function store(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $values = $request->validate(['message' => ['required', 'string', 'max:80'],
                'game_id' => ['present', 'nullable', 'integer', 'min:1'], 'round' => ['present', 'nullable', 'integer', 'min:1']]);
            app(RoomChat::class)->send($room, $player, $values['message'], $values['game_id'], $values['round']);
        });
    }
}
