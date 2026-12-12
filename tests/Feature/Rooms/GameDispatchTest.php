<?php

use App\Events\RoomChanged;
use App\Models\Game;
use App\Models\Room;
use App\Services\AcceptsChoice;
use App\Services\GameEngine;
use App\Services\GameMode;
use App\Services\GameModes;
use App\Services\GameSetup;
use App\Services\RoomService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Exceptions;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

uses(DatabaseTransactions::class);

it('dispatches every playable mode through the same lifecycle and rejects unknown modes', function () {
    $expected = ['quiz', 'blind_test', 'drawing', 'phrase', 'mini_games', 'tribunal', 'bluff', 'social', 'affinity', 'impostor', 'chain', 'confession', 'connection'];
    expect(GameModes::types())->toEqualCanonicalizing($expected);
    expect(array_keys(config('game_modes', [])))->toEqualCanonicalizing($expected);
    $rules = GameSetup::rules(new Request, true)['type'];
    foreach ($expected as $type) {
        expect(GameModes::for($type))->toBeInstanceOf(GameMode::class)
            ->and(validator(['type' => $type], ['type' => $rules])->passes())->toBeTrue();
    }
    expect(fn () => GameModes::for('unknown'))->toThrow(InvalidArgumentException::class);
});

it('rolls back a broken tick but still advances other rooms and reports the failed pass', function () {
    Exceptions::fake();
    $first = openRoom();
    $second = app(RoomService::class)->create();
    foreach ([$first, $second] as $room) {
        Game::create(['room_id' => $room->id, 'type' => 'quiz', 'state' => [], 'settings' => []]);
    }
    $this->mock(GameEngine::class)->shouldReceive('tick')->andReturnUsing(function (Room $room) use ($first) {
        $room->update(['point_target' => 1000]);
        if ($room->is($first)) {
            throw new RuntimeException('Failed room');
        }

        return Game::where('room_id', $room->id)->firstOrFail();
    });
    $this->artisan('games:tick')->assertFailed();
    Exceptions::assertReported(RuntimeException::class);
    expect($first->fresh()->point_target)->toBeNull()->and($second->fresh()->point_target)->toBe(1000);
    $this->artisan('plummo:readiness')->assertFailed();
});

it('routes choice submissions only to modes accepting the shared answer endpoint', function () {
    $choices = array_filter(GameModes::types(), fn ($type) => GameModes::for($type) instanceof AcceptsChoice);
    expect(array_values($choices))->toEqualCanonicalizing(['quiz', 'blind_test', 'mini_games', 'confession', 'connection', 'social', 'affinity', 'impostor']);
});

it('reads the players only once per scheduled room and excludes stale connections before ticking', function () {
    $room = openRoom();
    enterRoom($room);
    $room->update(['screen_seen_at' => now()]);
    $room->players()->update(['last_seen_at' => now()->subSeconds(20)]);
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'state' => [
        'phase' => 'answer', 'deadline' => now()->timestamp + 30,
    ], 'settings' => []]);
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->artisan('games:tick')->assertSuccessful();
    $reads = collect(DB::getQueryLog())->filter(fn ($query) => str_contains($query['query'], 'select * from `room_players`'));
    DB::disableQueryLog();
    expect($game->fresh()->state['phase'])->toBe('paused')
        ->and($reads)->toHaveCount(1);
});

it('skips idle rooms in both loops until the clock or a presence expires', function () {
    $this->freezeTime();
    $room = openRoom();
    [$id] = enterRoom($room);
    $room->update(['screen_seen_at' => now()]);
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'settings' => [], 'state' => [
        'phase' => 'answer', 'deadline' => now()->timestamp + 30,
        'round' => ['participants' => [$id], 'answers' => []],
    ]]);
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->artisan('games:tick')->assertSuccessful();
    $this->artisan('rooms:prune')->assertSuccessful();
    $queries = DB::getQueryLog();
    DB::disableQueryLog();
    expect($queries)->toHaveCount(2);
    $this->travel(15)->seconds();
    $room->players()->update(['last_seen_at' => now()]);
    $this->artisan('games:tick')->assertSuccessful();
    expect($game->fresh()->state['phase'])->toBe('paused');
});

it('wakes up two seconds early for the last breath clock', function () {
    $this->freezeTime();
    $room = openRoom();
    [$id] = enterRoom($room);
    $room->update(['screen_seen_at' => now()]);
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'settings' => ['duration' => 30], 'state' => [
        'phase' => 'answer', 'deadline' => now()->timestamp + 10,
        'round' => ['participants' => [$id], 'answers' => []],
        'bonuses' => ['enabled' => true, 'effects' => [], 'receipts' => [], 'clock' => ['lastActor' => $id]],
    ]]);
    $this->travel(8)->seconds();
    $this->artisan('games:tick')->assertSuccessful();
    expect($game->fresh()->state['bonuses']['clock']['lastUsed'])->toBeTrue();
});

it('reports a missing resource inside a game instead of treating it as a closed room', function () {
    Exceptions::fake();
    $room = openRoom();
    Game::create(['room_id' => $room->id, 'type' => 'quiz', 'state' => [], 'settings' => []]);
    $this->mock(GameEngine::class)->shouldReceive('tick')->andThrow(new NotFoundHttpException);
    $this->artisan('games:tick')->assertFailed();
});

it('continues pruning after a rollback and surfaces the failed room', function () {
    $first = openRoom();
    $second = app(RoomService::class)->create();
    Room::query()->whereKey([$first->id, $second->id])->update(['empty_since' => now()->subHour()]);
    $rooms = $this->partialMock(RoomService::class);
    $rooms->shouldReceive('refreshPresence')->withArgs(fn (Room $room) => $room->is($first))
        ->andThrow(new RuntimeException('Failed prune'));
    expect(fn () => $rooms->prune())->toThrow(RuntimeException::class, 'Failed prune');
    expect($first->fresh())->not->toBeNull()->and($second->fresh())->toBeNull();
});

it('partitions deadlines and requires every configured worker for readiness', function () {
    config(['app.tick_workers' => 2]);
    $this->freezeTime();
    $rooms = [openRoom(), app(RoomService::class)->create()];
    foreach ($rooms as $room) {
        Game::create(['room_id' => $room->id, 'type' => 'quiz', 'settings' => [], 'state' => [
            'phase' => 'answer', 'deadline' => now()->timestamp + 60,
        ]]);
    }
    $this->artisan('games:tick --worker=0')->assertSuccessful();
    foreach ($rooms as $room) {
        expect(Game::where('room_id', $room->id)->sole()->state['phase'])->toBe($room->id % 2 === 0 ? 'paused' : 'answer');
    }
    $this->artisan('plummo:readiness')->assertFailed();
    $this->artisan('games:tick --worker=1')->assertSuccessful();
    $this->artisan('plummo:readiness')->assertSuccessful();
    $this->travel(9)->seconds();
    $this->artisan('games:tick --worker=0')->assertSuccessful();
    $this->travel(2)->seconds();
    $this->artisan('plummo:readiness')->assertFailed();
});

it('reuses the locked room when broadcasting a scheduled transition', function () {
    Event::fake([RoomChanged::class]);
    config(['broadcasting.default' => 'reverb']);
    $room = openRoom();
    Game::create(['room_id' => $room->id, 'type' => 'quiz', 'settings' => [], 'state' => [
        'phase' => 'answer', 'deadline' => now()->timestamp + 60,
    ]]);
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->artisan('games:tick')->assertSuccessful();
    $queries = collect(DB::getQueryLog())->filter(fn ($query) => str_contains($query['query'], 'select * from `rooms`'));
    DB::disableQueryLog();
    expect($queries)->toHaveCount(1);
});
