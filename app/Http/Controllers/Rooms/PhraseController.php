<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\PhraseGame;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PhraseController extends RoomActionController
{
    public function action(Request $request, string $code, string $action): JsonResponse
    {
        abort_unless(in_array($action, ['draft', 'submit', 'vote'], true), 404);

        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request, $action): void {
            $values = $request->validate([...self::ROUND_RULES,
                ...($action === 'vote' ? ['choice' => ['required', 'string', 'max:36']] : ['suffix' => ['present', 'nullable', 'string', 'max:150']])]);
            if ($action === 'vote') {
                app(PhraseGame::class)->vote($room, $player, $values['choice'], $values['game_id'], $values['round']);
            } else {
                app(PhraseGame::class)->write($room, $player, $values['suffix'] ?? '', $action === 'submit', $values['game_id'], $values['round']);
            }
        });
    }
}
