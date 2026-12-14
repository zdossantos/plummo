<?php

namespace App\Http\Controllers\Rooms;

use App\Events\RoomChanged;
use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\GameEngine;
use App\Services\PartyExtras;
use App\Services\PartyMemories;
use App\Services\PartyProgram;
use App\Services\PartyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartyController extends RoomActionController
{
    public function __invoke(Request $request, string $code): JsonResponse
    {
        $action = $request->validate(['action' => 'required|string|max:60'])['action'];

        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request, $action): void {
            abort_unless($player->connected(), 403);
            if ($action === 'extra_predict') {
                $data = $request->validate(['id' => 'required|uuid', 'game_id' => 'required|integer', 'pick' => 'required|integer|min:1']);
                app(PartyExtras::class)->predict($room, $player, $data['id'], (int) $data['game_id'], (int) $data['pick'], app(GameEngine::class)->time());
            } elseif (str_starts_with($action, 'memory_')) {
                app(PartyMemories::class)->action($room, $player, $action, $request->all());
            } else {
                $data = $request->validate(['id' => 'nullable|uuid', 'game_id' => 'nullable|integer', 'mode' => 'sometimes|in:express,coop',
                    'format' => 'required_with:mood|prohibited_if:mode,coop|in:'.implode(',', array_keys(PartyProgram::FORMATS)),
                    'mood' => 'required_with:format|prohibited_if:mode,coop|in:'.implode(',', array_keys(PartyProgram::MOODS)),
                    'round' => 'sometimes|integer|between:1,3',
                    'option' => 'sometimes|string', 'stage' => 'required_if:action,duel|in:predict,play',
                    'pick' => 'required_if:action,duel|integer|min:0',
                    'missions' => 'sometimes|boolean', 'owner' => 'sometimes|integer', 'verdict' => 'sometimes|in:yes,no,pass', 'finale' => 'sometimes|boolean', 'suspend_target' => 'sometimes|boolean']);
                app(PartyService::class)->action($room, $player, $action, $data);
            }
            if (config('broadcasting.default') !== 'null') {
                event(new RoomChanged($room->code));
            }
        });
    }
}
