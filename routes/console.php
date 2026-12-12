<?php

use App\Models\Game;
use App\Models\Room;
use App\Services\ContentImports;
use App\Services\GameEngine;
use App\Services\RoomService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

Artisan::command('rooms:prune', function (RoomService $rooms) {
    $this->info('Expired rooms removed: '.$rooms->prune());
})->purpose('Remove rooms empty for thirty minutes');

Schedule::command('rooms:prune')->everyMinute()->withoutOverlapping();

Artisan::command('imports:prune', function (ContentImports $imports) {
    $this->info('Expired imports removed: '.$imports->prune());
})->purpose('Remove expired import previews and temporary files');
Schedule::command('imports:prune')->everyMinute()->withoutOverlapping();

$schedulerHeartbeat = 'plummo:games-tick:alive';

Artisan::command('games:tick', function (RoomService $rooms, GameEngine $games) use ($schedulerHeartbeat) {
    $codes = Room::whereIn('id', Game::where('status', 'active')->select('room_id'))->orderBy('id')->pluck('code');
    foreach ($codes as $code) {
        try {
            $rooms->locked($code, fn ($room) => $games->tick($room));
        } catch (NotFoundHttpException) {
            // A concurrent closure may already have removed this room.
        }
    }
    Cache::put($schedulerHeartbeat, true, 10);
})->purpose('Advance game deadlines and connection pauses');
Schedule::command('games:tick')->everySecond()->withoutOverlapping();

Artisan::command('plummo:readiness', function () use ($schedulerHeartbeat): int {
    try {
        DB::table('rooms')->limit(1)->value('entry_locked');
    } catch (Throwable) {
        $this->error('Database or room schema unavailable.');

        return 1;
    }

    try {
        $running = Cache::get($schedulerHeartbeat) === true;
    } catch (Throwable) {
        $this->error('Shared cache unavailable.');

        return 1;
    }
    if (! $running) {
        $this->error('Scheduler heartbeat missing or stale.');

        return 1;
    }
    $this->info('Database, shared cache and scheduler ready.');

    return 0;
})->purpose('Check the game schema and the scheduler heartbeat in the shared cache');
