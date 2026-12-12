<?php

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
    $reads = collect(DB::getQueryLog())->filter(fn ($query) => str_contains($query['query'], 'from `room_players`'));
    DB::disableQueryLog();
    expect($game->fresh()->state['phase'])->toBe('paused')
        ->and($reads)->toHaveCount(1);
});
