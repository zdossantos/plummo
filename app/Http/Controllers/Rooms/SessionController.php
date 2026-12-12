<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\GameEngine;
use App\Services\GameSetup;
use App\Services\PartyMemories;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class SessionController extends RoomActionController
{
    public function update(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $this->rooms->requireChief($room, $player);
            abort_if($room->party !== null || app(GameEngine::class)->active($room) !== null, 409);
            $data = $request->validate([
                'action' => ['required', 'in:configure,extend,restart'],
                'target' => ['present_unless:action,extend', 'nullable', 'integer', 'min:1', 'max:4294967295'],
                'extra' => ['required_if:action,extend', 'integer', 'min:1', 'max:4294967295'],
                'confirm' => ['accepted_if:action,restart'],
            ], [
                'action.*' => __('rooms.invalid_session'), 'target.*' => __('rooms.invalid_points'),
                'extra.*' => __('rooms.invalid_points'), 'confirm.*' => __('rooms.confirm_restart'),
            ]);
            if ($data['action'] === 'extend') {
                $target = (int) $room->players()->max('score') + (int) $data['extra'];
                if ($target > 4294967295) {
                    throw ValidationException::withMessages(['extra' => __('rooms.invalid_points')]);
                }
            } else {
                $target = $data['target'] === null ? null : (int) $data['target'];
            }
            if ($room->point_target !== $target || $data['action'] === 'restart') {
                app(GameSetup::class)->reset($room);
            }
            if ($data['action'] === 'restart') {
                app(PartyMemories::class)->forget($room);
                $room->players()->update(['score' => 0]);
            }
            $room->update(['point_target' => $target]);
        });
    }
}
