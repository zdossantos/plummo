<?php

use App\Models\Game;
use App\Models\RoomPlayer;
use App\Services\PartyMemories;
use App\Services\RoomService;
use App\Services\TribunalGame;
use Database\Seeders\TribunalCatalogSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Symfony\Component\HttpKernel\Exception\HttpException;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

it('shows only facts of the current finished game to participants and host and excludes removed players', function () {
    $room = openRoom();
    [$chief] = enterRoom($room);
    [$other] = enterRoom($room);
    $players = $room->players()->get();
    $me = $players->findOrFail($chief);
    $record = ['scores' => [$chief => 5, $other => 5], 'majority' => ['ids' => [$other], 'value' => 2, 'total' => 2]];
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'status' => 'finished', 'settings' => [], 'state' => ['highlights' => [1 => $record]]]);
    $view = ['id' => $game->id, 'phase' => 'results'];
    $service = new PartyMemories;
    $result = $service->view($room, $me, false, $view, $players);
    expect($result['awards'][0]['ids'])->toBe([$other])
        ->and($result['recap'])->toBe(['games' => 1, 'rounds' => 1, 'leadChanges' => 0, 'duel' => null])
        ->and($service->view($room, $me, false, ['id' => $game->id, 'phase' => 'answer'], $players))->not->toHaveKey('recap')
        ->and($service->view($room, null, false, $view, $players))->toBe([])
        ->and($service->view($room, null, true, $view, $players)['awards'])->toBe($result['awards'])
        ->and($service->view($room, $me, false, ['id' => $game->id, 'phase' => 'answer'], $players)['awards'] ?? [])->toBe([]);
    RoomPlayer::findOrFail($other)->update(['removed_at' => now(), 'left_at' => now()]);
    expect($service->view($room, $me, false, $view, $room->players()->get())['awards'])->toBe([]);
});

it('rejects a skip from a non-chief or an old result', function () {
    $room = openRoom();
    [$chief] = enterRoom($room);
    [$other] = enterRoom($room);
    $service = new PartyMemories;
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'status' => 'finished', 'settings' => [], 'state' => []]);
    $room->refresh();
    expect(fn () => $service->action($room, RoomPlayer::findOrFail($other), 'memory_skip', ['game_id' => $game->id]))->toThrow(HttpException::class)
        ->and(fn () => $service->action($room, RoomPlayer::findOrFail($chief), 'memory_skip', ['game_id' => $game->id - 1]))->toThrow(HttpException::class);
    $service->action($room, RoomPlayer::findOrFail($chief), 'memory_skip', ['game_id' => $game->id]);
    expect($room->fresh()->memories['skip'])->toBe($game->id);
});

it('starts a best of only for a finished game with a verified distinction', function () {
    $room = openRoom();
    [$chief] = enterRoom($room);
    $me = RoomPlayer::findOrFail($chief);
    $room->refresh();
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'status' => 'finished', 'settings' => [], 'state' => []]);
    $service = new PartyMemories;
    expect(fn () => $service->action($room, $me, 'memory_replay', ['game_id' => $game->id]))->toThrow(HttpException::class);
    $game->update(['state' => ['highlights' => [1 => ['scores' => [], 'majority' => ['ids' => [$chief], 'value' => 2, 'total' => 3]]]]]);
    $service->action($room, $me, 'memory_replay', ['game_id' => $game->id]);
    $started = $room->fresh()->memories['replay']['at'];
    $this->travel(2)->seconds();
    $service->action($room, $me, 'memory_replay', ['game_id' => $game->id]);
    expect($room->fresh()->memories['replay']['at'])->toBe($started);
});

it('requires per-round artist consent, shows only the revealed exhibit once on TV and allows withdrawal', function () {
    $room = openRoom();
    [$chief] = enterRoom($room);
    [$other] = enterRoom($room);
    enterRoom($room);
    $me = RoomPlayer::findOrFail($chief);
    $room->refresh();
    $service = new PartyMemories;
    $stroke = ['id' => 1, 'width' => 5, 'color' => '#654321', 'points' => [[0.2, 0.2]], 'input_points' => [[0.1, 0.1]]];
    $game = Game::create(['room_id' => $room->id, 'type' => 'drawing', 'status' => 'active', 'settings' => [], 'state' => ['phase' => 'drawing', 'deadline' => now()->timestamp + 50, 'number' => 1, 'round' => ['artist' => $chief, 'canvas' => [$stroke], 'word' => 'girafe']]]);
    $data = ['game_id' => $game->id, 'round' => 1];
    $service->capture($room, $game);
    expect($room->memories['drawing'] ?? null)->toBeNull();
    expect(fn () => $service->action($room, RoomPlayer::findOrFail($other), 'memory_share', $data))->toThrow(HttpException::class)
        ->and(fn () => $service->action($room, $me, 'memory_share', [...$data, 'round' => 2]))->toThrow(HttpException::class);
    $service->action($room, $me, 'memory_share', $data);
    $service->capture($room, $game);
    expect($room->memories['drawing'] ?? null)->toBeNull();
    $game->update(['state' => [...$game->state, 'phase' => 'reveal']]);
    $service->capture($room, $game);
    expect($room->memories['drawing']['word'])->toBe('girafe')
        ->and($room->memories['drawing']['strokes'][0])->not->toHaveKey('input_points');
    $game->update(['status' => 'dismissed']);
    $this->seed(TribunalCatalogSeeder::class);
    $tribunal = app(TribunalGame::class);
    $debate = $tribunal->start($room, ['packs' => [], 'rounds' => 1, 'duration' => 20]);
    $screen = $tribunal->view($room, $debate, null, true);
    expect($screen['round']['question'])->toContain('girafe')
        ->and($screen['round']['exhibit']['strokes'])->toHaveCount(1)
        ->and($tribunal->view($room, $debate, $me)['round']['exhibit'])->toBeNull()
        ->and($tribunal->view($room, $debate, null)['round']['exhibit'])->toBeNull();
    $otherRoom = app(RoomService::class)->create();
    expect($service->exhibit($otherRoom, $debate))->toBeNull();
    $service->action($room, $me, 'memory_revoke', $data);
    expect($room->fresh()->memories['drawing'] ?? null)->toBeNull()
        ->and($tribunal->view($room, $debate, null, true)['round']['question'])->toBe($debate->state['round']['question']);
});

it('limits personality choices to the owner and removes them with the player', function () {
    $room = openRoom();
    [$id] = enterRoom($room);
    [$other] = enterRoom($room);
    $player = RoomPlayer::findOrFail($id);
    $room->refresh();
    $service = new PartyMemories;
    expect(fn () => $service->action($room, $player, 'memory_personality', ['personality' => 'secret']))->toThrow(HttpException::class);
    $service->action($room, $player, 'memory_personality', ['personality' => 'shy', 'player_id' => $other]);
    $view = $service->view($room, null, true, null, $room->players()->get());
    expect($view['personalities'])->toBe([$id => 'shy']);
    $service->forget($room, $id);
    expect($service->view($room, null, true, null, $room->players()->get())['personalities'] ?? [])->toBe([]);
});

it('purges awards per room and carries a single unused exhibit only to the next free games', function () {
    $room = openRoom();
    $elsewhere = app(RoomService::class)->create();
    $settings = ['type' => 'quiz', 'status' => 'dismissed', 'settings' => [], 'state' => ['highlights' => [1 => ['scores' => []]], 'number' => 7]];
    $local = Game::create([...$settings, 'room_id' => $room->id]);
    $foreign = Game::create([...$settings, 'room_id' => $elsewhere->id]);
    $room->update(['memories' => ['personalities' => [5 => 'star'], 'drawing' => ['artist' => 5], 'skip' => $local->id, 'replay' => ['game' => $local->id, 'at' => 2]]]);
    $service = new PartyMemories;
    $service->forget($room, keepDrawing: true);
    expect($local->fresh()->state)->toBe(['number' => 7])
        ->and($foreign->fresh()->state)->toHaveKey('highlights')
        ->and($room->memories)->toBe(['personalities' => [5 => 'star'], 'drawing' => ['artist' => 5]]);
    $service->forget($room);
    expect($room->memories)->toBe(['personalities' => [5 => 'star']]);
});
