<?php

namespace App\Console\Commands;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\GameEngine;
use App\Services\RoomService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Throwable;

class TickGames extends Command
{
    /** @return array<int, string> */
    public static function heartbeats(): array
    {
        $count = config()->integer('app.tick_workers');

        return array_map(fn (int $worker) => "plummo:games-tick:$count:$worker", range(0, $count - 1));
    }

    protected $signature = 'games:tick {--worker=0}';

    protected $description = 'Advance game deadlines and connection pauses';

    public function handle(RoomService $rooms, GameEngine $games): int
    {
        $worker = $this->option('worker');
        $keys = self::heartbeats();
        if (! isset($keys[$worker])) {
            $this->error('Invalid scheduler worker.');

            return self::INVALID;
        }

        $running = Game::select('room_id')->where('status', 'active')->whereNotNull('tick_at');
        $active = Room::select('id', 'code')->where(function ($rooms) use ($running) {
            $rooms->whereIn('id', (clone $running)->where('tick_at', '<=', (float) now()->format('U.u')))
                ->orWhere(function ($rooms) use ($running) {
                    $rooms->whereIn('id', $running)->where(fn ($room) => $room
                        ->whereNull('screen_seen_at')->orWhere('screen_seen_at', '<=', now()->subSeconds(15))
                        ->orWhereNotNull('empty_since')->orWhereIn('id', RoomPlayer::staleRooms()));
                });
        });
        if (count($keys) > 1) {
            $active->whereRaw('MOD(id, ?) = ?', [count($keys), $worker]);
        }
        $failed = 0;
        foreach ($active->lazyById(200) as $candidate) {
            try {
                $rooms->locked($candidate->code, fn (Room $room, $players) => $games->tick($room, $players), skipBusy: true);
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
        Cache::put($keys[$worker], true, 10);

        return self::SUCCESS;
    }
}
