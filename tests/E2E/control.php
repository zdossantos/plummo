<?php

use App\Models\Content;
use App\Models\Pack;
use App\Models\Room;
use App\Models\Tag;
use App\Services\GameEngine;
use App\Services\RoomService;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (PHP_SAPI !== 'cli' || ! $app->environment('testing') || $app->configurationIsCached()
    || DB::connection()->getDatabaseName() !== 'plummo_testing' || DB::connection()->getConfig('host') !== '127.0.0.1') {
    throw new RuntimeException('An isolated local plummo_testing database is required.');
}

if ($argv[1] === 'new-session') {
    // All Playwright devices share localhost. Keep throttling within each scenario.
    if (config('cache.default') !== 'file' || ! getenv('LARAVEL_STORAGE_PATH')) {
        throw new RuntimeException('An isolated file cache is required.');
    }
    RateLimiter::clear(md5('room-traffic127.0.0.1'));
    foreach (['room-host:', 'room-join:'] as $prefix) {
        RateLimiter::clear($prefix.sha1('|127.0.0.1'));
    }
    exit;
}

if ($argv[1] === 'seed') {
    DB::transaction(function () {
        $samples = str_repeat("\x01\x01", 8000);
        $wav = 'RIFF'.pack('V', 36 + strlen($samples)).'WAVEfmt '.pack('VvvVVvv', 16, 1, 1, 8000, 16000, 2, 16).'data'.pack('V', strlen($samples)).$samples;
        Storage::disk('local')->put('audio/e2e.wav', $wav);
        $tag = Tag::create(['name' => 'Playwright']);
        Pack::create(['name' => 'Playwright'])->tags()->sync([$tag->id]);
        foreach (range(1, 24) as $i) {
            foreach ([
                'blind_test' => ['title' => 'Track '.$i, 'artist' => 'Band', 'audio_path' => 'audio/e2e.wav'],
                'bluff' => ['question' => 'Definition '.$i, 'answer' => 'Truth', 'format' => 'definition'],
                'quiz' => ['question' => 'Question '.$i, 'choices' => ['A', 'B', 'C', 'D'], 'correct' => 0],
                'social' => ['question' => 'Who orders dessert twice? '.$i],
                'affinity' => ['question' => 'Destination '.$i, 'choices' => ['Rome', 'Paris', 'Lille', 'Nice']],
                'impostor' => ['word' => 'Beach '.$i, 'other' => 'Pool '.$i],
                'phrase' => ['prompt' => 'One day '.$i.','],
                'drawing' => ['word' => 'Elephant '.$i],
                'tribunal' => ['question' => 'Should Plummos get holidays? '.$i],
            ] as $type => $payload) {
                Content::create(['type' => $type, 'published' => true, 'payload' => $payload])->tags()->sync([$tag->id]);
            }
        }
    });
    exit;
}

// Pin the first draw so the screen reload regression is independent of shuffle.
if ($argv[1] === 'music-first') {
    app(RoomService::class)->locked($argv[2], function (Room $room): void {
        $p = $room->party;
        if (($p['phase'] ?? null) !== 'ready') {
            throw new LogicException;
        }
        $i = array_search('blind_test', $p['program'], true);
        if ($i === false) {
            throw new LogicException;
        }
        foreach (['program', 'trials'] as $field) {
            [$p[$field][0], $p[$field][$i]] = [$p[$field][$i], $p[$field][0]];
        }
        $room->update(['party' => $p]);
    });
    exit;
}

if ($argv[1] !== 'advance') {
    throw new InvalidArgumentException;
}

// Change only the current deadline. Use the same lock, transitions and projection as a poll.
$rooms = app(RoomService::class);
$result = $rooms->locked($argv[2], function (Room $room) use ($rooms) {
    $game = app(GameEngine::class)->active($room);
    if ($game && isset($game->state['deadline'])) {
        $game->update(['state' => [...$game->state, 'deadline' => microtime(true) - 0.1]]);
    } elseif (isset($room->party['deadline'])) {
        $room->update(['party' => [...$room->party, 'deadline' => microtime(true) - 0.1]]);
    }

    return $rooms->state($room);
});
echo json_encode($result, JSON_THROW_ON_ERROR);
