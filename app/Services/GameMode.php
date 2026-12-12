<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Database\Eloquent\Collection;

interface GameMode
{
    /** @param array<string, mixed> $settings */
    public function start(Room $room, array $settings): Game;

    /** @param Collection<int, RoomPlayer> $online Current connections, including spectators, under the room lock. */
    public function tick(Room $room, Game $game, Collection $online): Game;

    /** @return array<string, mixed> */
    public function view(Room $room, Game $game, ?RoomPlayer $me, bool $screen): array;
}
