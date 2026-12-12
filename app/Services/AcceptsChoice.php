<?php

namespace App\Services;

use App\Models\Room;
use App\Models\RoomPlayer;

interface AcceptsChoice extends GameMode
{
    public function answer(Room $room, RoomPlayer $player, int $gameId, int $roundNumber, int $choice): void;
}
