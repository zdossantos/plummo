<?php

namespace App\Http\Controllers\Rooms;

use App\Http\Controllers\Controller;
use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\RoomService;
use App\Services\RoomSnapshot;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class RoomActionController extends Controller
{
    protected const array ROUND_RULES = ['game_id' => 'required|integer|min:1', 'round' => 'required|integer|min:1'];

    public function __construct(protected RoomService $rooms) {}

    /**
     * Resolve identity and return the resulting private state under the same lock.
     * Presence and return also use this path, so actions enforce their own role and presence rules.
     *
     * @param  Closure(Room, RoomPlayer): void  $action
     */
    protected function asPlayer(Request $request, string $code, Closure $action, int $status = 200): JsonResponse
    {
        $state = $this->rooms->locked($code, function (Room $room) use ($request, $action): RoomSnapshot {
            $player = $this->rooms->requirePlayer($room, $request);
            $action($room, $player);

            return $this->rooms->snapshot($room, $player);
        });

        return $state->response($request, $status);
    }
}
