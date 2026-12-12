<?php

namespace App\Console\Commands;

use App\Models\Game;
use App\Models\Room;
use App\Services\GameEngine;
use App\Services\RoomService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

class TickGames extends Command
{
    public const string HEARTBEAT = 'plummo:games-tick:alive';

    protected $signature = 'games:tick';

    protected $description = 'Advance game deadlines and connection pauses';

    public function handle(RoomService $rooms, GameEngine $games): int
    {
        $active = Room::select('id', 'code')->whereIn('id', Game::where('status', 'active')->select('room_id'));
        $failed = 0;
        foreach ($active->lazyById(200) as $candidate) {
            try {
                $rooms->locked($candidate->code, fn (Room $room, $players) => $games->tick($room, $players));
            } catch (NotFoundHttpException) {
                // A concurrent closure may already have removed this room.
            } catch (Throwable $exception) {
                // The failed transaction has rolled back. Other rooms still have deadlines.
                report($exception);
                $failed++;
            }
        }
        if ($failed > 0) {
            $this->error("Failed to advance {$failed} room(s).");

            return self::FAILURE;
        }
        Cache::put(self::HEARTBEAT, true, 10);

        return self::SUCCESS;
    }
}
