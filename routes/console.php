<?php

use App\Console\Commands\TickGames;
use App\Services\ContentImports;
use App\Services\RoomService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('rooms:prune', function (RoomService $rooms) {
    $this->info('Expired rooms removed: '.$rooms->prune());
})->purpose('Remove rooms empty for thirty minutes');

Schedule::command('rooms:prune')->everyMinute()->withoutOverlapping(10)->runInBackground();

Artisan::command('imports:prune', function (ContentImports $imports) {
    $this->info('Expired imports removed: '.$imports->prune());
})->purpose('Remove expired import previews and temporary files');
Schedule::command('imports:prune')->everyMinute()->withoutOverlapping(10)->runInBackground();

foreach (array_keys(TickGames::heartbeats()) as $worker) {
    $tick = Schedule::command("games:tick --worker=$worker")->everySecond()->withoutOverlapping(2);
    if (config('app.tick_workers') > 1) {
        $tick->runInBackground();
    }
}

Artisan::command('plummo:readiness', function (): int {
    try {
        DB::table('rooms')->limit(1)->value('entry_locked');
        DB::table('games')->limit(1)->value('tick_at');
    } catch (Throwable) {
        $this->error('Database or room schema unavailable.');

        return 1;
    }

    try {
        $keys = TickGames::heartbeats();
        $running = count(array_filter(Cache::many($keys), fn ($value) => $value === true)) === count($keys);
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

Artisan::command('plummo:stats {--days=30}', function () {
    $days = max(1, min(365, (int) $this->option('days')));
    $rows = DB::table('play_counts')->where('day', '>=', now()->subDays($days - 1)->toDateString())
        ->selectRaw('metric, SUM(total) as total')->groupBy('metric')->orderBy('metric')->pluck('total', 'metric');
    $this->table(['Indicateur', 'Total'], $rows->map(fn ($total, $name) => [$name, $total])->values()->all());
    foreach (['duration_seconds' => 'Durée moyenne (s)', 'rounds' => 'Manches par salon'] as $name => $title) {
        if ($rows->get('rooms_closed')) {
            $this->line($title.' · '.round((int) $rows->get($name) / (int) $rows->get('rooms_closed'), 1));
        }
    }
})->purpose('Afficher les compteurs agrégés de Plummo');

Schedule::call(fn () => DB::table('play_counts')->where('day', '<', now()->subDays(364)->toDateString())->delete())->daily();
