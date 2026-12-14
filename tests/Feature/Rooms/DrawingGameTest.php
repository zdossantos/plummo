<?php

use App\Models\Content;
use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\DrawingGame;
use App\Services\GameEngine;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);
beforeEach(function () {
    $this->withCredentials();
    $this->freezeTime();
});

function drawingAction(Room $room, array $values = []): array
{
    $game = Game::findOrFail(Game::where('room_id', $room->id)->orderByDesc('id')->value('id'));

    return ['game_id' => $game->id, 'round' => $game->state['number'], ...$values];
}
function startDrawing(Room $room, string $token, int $tours = 1): Game
{
    test()->withCookie('plummo_player_'.$room->code, $token)->startReadyGame($room, ['type' => 'drawing', 'packs' => [drawingPack()], 'rounds' => $tours, 'duration' => 90])->assertCreated();

    return Game::where('room_id', $room->id)->sole();
}
function chooseDrawing(Room $room, string $token): string
{
    test()->withCookie('plummo_player_'.$room->code, $token)->postJson('/rooms/'.$room->code.'/drawing/choose', drawingAction($room, ['choice' => 0]))->assertOk()->assertJsonPath('game.phase', 'drawing');

    return Game::findOrFail(Game::where('room_id', $room->id)->orderByDesc('id')->value('id'))->state['round']['word'];
}
function drawingHeartbeat(Room $room): void
{
    $room->update(['screen_seen_at' => now()]);
    $room->players()->whereNull('left_at')->whereNull('disconnected_at')->update(['last_seen_at' => now()]);
}

it('requires two players and validates drawing settings, private words and history', function () {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    $pack = drawingPack();
    $settings = ['type' => 'drawing', 'packs' => [$pack], 'rounds' => 1, 'duration' => 90];
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, $settings)->assertUnprocessable();
    [, $two] = enterRoom($room, 'Alex');
    $this->startReadyGame($room, $settings)->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, [...$settings, 'rounds' => 6])->assertUnprocessable();
    $this->startReadyGame($room, [...$settings, 'duration' => 29])->assertUnprocessable();
    $this->startReadyGame($room, $settings)->assertCreated()->assertJsonPath('game.phase', 'selecting')->assertJsonCount(3, 'game.me.words')->assertJsonPath('game.round.artistId', $artist);
    $this->assertDatabaseCount('room_content_history', 3);
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonMissingPath('game.me.words')->assertJsonPath('game.round.word', null);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.me.words', [])->assertJsonPath('game.round.word', null);
    $this->postJson('/rooms/'.$room->code.'/drawing/choose', drawingAction($room, ['choice' => 0]))->assertForbidden();
    $this->travel(15)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'drawing');
    expect(Game::where('room_id', $room->id)->sole()->state['deadline'])->toBe(app(GameEngine::class)->time() + 90);
});

it('normalizes accents and separators, gives a private hint and scores once', function () {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$first, $two] = enterRoom($room, 'Alex');
    [$last, $three] = enterRoom($room, 'Sam');
    startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => 'zzzzzz']))->assertOk()->assertJsonPath('game.me.found', false);
    $this->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => mb_substr($word, 0, -1)]))->assertOk()->assertJsonPath('game.me.near', true)->assertJsonPath('game.me.found', false);
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonMissingPath('game.me.near')->assertJsonPath('game.round.word', null);
    $this->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => ' '.str_replace('É', 'e-', mb_strtoupper($word)).' !']))->assertOk()->assertJsonPath('game.me.points', 100);
    $this->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertConflict();
    $this->travel(1)->seconds();
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.phase', 'reveal')->assertJsonPath('game.round.word', $word);
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(65)->and(RoomPlayer::findOrFail($first)->score)->toBe(100)->and(RoomPlayer::findOrFail($last)->score)->toBe(30);
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'selecting')->assertJsonPath('game.round.artistId', $first);
});

it('shares occupied-rank points on ties and cancels the interrupted drawing on paused stop', function () {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$first, $two] = enterRoom($room, 'Alex');
    [$last, $three] = enterRoom($room, 'Sam');
    enterRoom($room, 'Pat');
    startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.me.points', 83);
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(43)->and(RoomPlayer::findOrFail($first)->score)->toBe(83)->and(RoomPlayer::findOrFail($last)->score)->toBe(83);
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/game/stop')->assertConflict();
    $this->postJson('/rooms/'.$room->code.'/game/pause')->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertConflict();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/game/stop')->assertOk();
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(0)->and(RoomPlayer::findOrFail($first)->score)->toBe(0)->and(RoomPlayer::findOrFail($last)->score)->toBe(0);
    expect(Game::where('room_id', $room->id)->sole()->state['scores'])->each->toBe(0);
});

it('preserves completed drawing scores when stopping during reveal or a later drawing', function (bool $nextDrawing, bool $direct) {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$guesser, $two] = enterRoom($room, 'Alex');
    [, $three] = enterRoom($room, 'Sam');
    startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->travel(90)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'reveal');
    if ($nextDrawing) {
        $this->travel(3)->seconds();
        $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'selecting');
        $word = chooseDrawing($room, $two);
        $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    }
    $this->withCookie('plummo_player_'.$room->code, $one);
    if ($direct) {
        $this->postJson('/rooms/'.$room->code.'/game/cancel', drawingAction($room))->assertOk();
    } else {
        $this->postJson('/rooms/'.$room->code.'/game/pause')->assertOk();
        $this->postJson('/rooms/'.$room->code.'/game/stop')->assertOk();
    }
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(33)->and(RoomPlayer::findOrFail($guesser)->score)->toBe(100);
    $scores = Game::where('room_id', $room->id)->sole()->state['scores'];
    expect($scores[$artist])->toBe(33)->and($scores[$guesser])->toBe(100);
})->with([false, true])->with([false, true]);

it('finishes each player rotation and then returns cumulative results at the point target', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    $game = startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.phase', 'reveal');
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'selecting');
    $word = chooseDrawing($room, $two);
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.phase', 'reveal');
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'results');
    expect($game->fresh()->state['number'])->toBe(2);
    $this->postJson('/rooms/'.$room->code.'/game/lobby')->assertJsonPath('game', null);
    $this->assertDatabaseCount('room_content_history', 6);
    $room->update(['point_target' => 131]);
    $this->startReadyGame($room, ['type' => 'drawing', 'packs' => $game->settings['packs'], 'rounds' => 5, 'duration' => 90])->assertUnprocessable();
    $this->startReadyGame($room, ['type' => 'drawing', 'packs' => $game->settings['packs'], 'rounds' => 1, 'duration' => 90])->assertCreated();
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.phase', 'reveal');
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'results')->assertJsonPath('game.targetReached', true);
});

it('freezes an absent artist, allows guesses and requires unanimous connected votes to skip', function () {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$first, $two] = enterRoom($room, 'Alex');
    [, $three] = enterRoom($room, 'Sam');
    $game = startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->travel(5)->seconds();
    $this->postJson('/rooms/'.$room->code.'/leave')->assertJsonPath('game.phase', 'artist_missing');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertJsonPath('game.phase', 'artist_missing');
    $this->postJson('/rooms/'.$room->code.'/drawing/skip', drawingAction($room))->assertJsonPath('game.phase', 'artist_missing');
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/skip', drawingAction($room))->assertJsonPath('game.phase', 'reveal');
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(33)->and(RoomPlayer::findOrFail($first)->score)->toBe(100);
    expect($game->fresh()->state['round']['canvas'])->toBe([]);
});

it('cancels skip votes and resumes five seconds after artist return with the frozen duration', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    [, $three] = enterRoom($room, 'Sam');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $this->travel(5)->seconds();
    $this->postJson('/rooms/'.$room->code.'/leave')->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/skip', drawingAction($room))->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/return')->assertJsonPath('game.phase', 'resuming');
    $this->travel(5)->seconds();
    drawingHeartbeat($room);
    $response = $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'drawing');
    expect($response->json('game.deadline'))->toBe(app(GameEngine::class)->time() + 85);
    $this->postJson('/rooms/'.$room->code.'/game/pause')->assertJsonPath('game.phase', 'paused');
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/skip', drawingAction($room))->assertConflict();
});

it('adds new and returning undrawn players at the end of the tour and rejects stale actions', function () {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$next, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    [$new, $three] = enterRoom($room, 'Sam');
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $old = drawingAction($room, ['choice' => 0]);
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.round.artistId', $next);
    $this->postJson('/rooms/'.$room->code.'/drawing/choose', $old)->assertConflict();
    $word = chooseDrawing($room, $two);
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->travel(3)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.round.artistId', $new);
});

it('retains the current drawing through a general pause and resumes an available artist only once', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $this->travel(5)->seconds();
    $this->postJson('/rooms/'.$room->code.'/leave')->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/game/pause')->assertJsonPath('game.phase', 'paused');
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/return')->assertJsonPath('game.phase', 'paused');
    $this->postJson('/rooms/'.$room->code.'/game/resume')->assertJsonPath('game.phase', 'resuming');
    $this->travel(5)->seconds();
    drawingHeartbeat($room);
    $response = $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'drawing');
    expect($response->json('game.deadline'))->toBe(app(GameEngine::class)->time() + 85);
});

it('waits at a drawing boundary with one player and resumes when a second arrives', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one, 2);
    chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/leave')->assertJsonPath('game.phase', 'reveal');
    $this->travel(3)->seconds();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'waiting');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/return')->assertJsonPath('game.phase', 'resuming');
    $this->travel(5)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'selecting');
});

it('preserves completed awards while waiting for players or resuming that wait', function (bool $resume) {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$guesser, $two] = enterRoom($room, 'Alex');
    [, $three] = enterRoom($room, 'Sam');
    startDrawing($room, $one, 2);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/leave')->assertJsonPath('game.phase', 'reveal');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/leave')->assertOk();
    $this->travel(3)->seconds();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'waiting');
    if ($resume) {
        $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/return')->assertJsonPath('game.phase', 'resuming');
    }
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/game/pause')->assertOk();
    $this->postJson('/rooms/'.$room->code.'/game/stop')->assertOk();
    expect(RoomPlayer::findOrFail($artist)->score)->toBe(33)->and(RoomPlayer::findOrFail($guesser)->score)->toBe(100);
})->with([false, true]);

it('recovers depleted words without erasing previously revealed history', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    $game = startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    Content::where('type', 'drawing')->update(['published' => false]);
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.exhausted', true);
    Content::where('type', 'drawing')->update(['published' => true]);
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/game-recovery', ['packs' => $game->settings['packs'], 'allow_repeats' => false])->assertJsonPath('game.phase', 'resuming');
    $this->travel(5)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'selecting');
    $this->assertDatabaseCount('room_content_history', 6);
});

it('puts a returning undrawn player behind a newer arrival without repeating the artist', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [$later, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    // The initial artist remains marked drawn when a pending player leaves.
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/leave')->assertOk();
    [$new, $three] = enterRoom($room, 'Sam');
    $this->withCookie('plummo_player_'.$room->code, $three)->postJson('/rooms/'.$room->code.'/presence')->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/return')->assertOk();
    $this->travel(3)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.round.artistId', $new);
    $word = chooseDrawing($room, $three);
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk();
    $this->travel(3)->seconds();
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.round.artistId', $later);
});

function drawingStroke(Room $room, array $values = []): array
{
    return drawingAction($room, ['revision' => 0, 'id' => 1, 'offset' => 0, 'color' => '#35236b', 'width' => 4, 'points' => [[0.1, 0.2], [0.5, 0.8]], ...$values]);
}

it('accepts each controller palette color for a stroke', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    foreach (json_decode(file_get_contents(resource_path('js/assets/ink.json')), true) as $index => $color) {
        $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room, ['id' => $index + 1, 'color' => $color]))->assertOk()->assertJsonPath('game.round.canvas.'.$index.'.color', $color);
    }
});

it('authorizes drawing commands only for the current artist and keeps words private', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    $this->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room))->assertConflict();
    chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room))->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room))->assertOk()->assertJsonCount(1, 'game.round.canvas');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.round.word', null)->assertJsonPath('game.me.words', [])->assertJsonPath('game.me.word', null)->assertJsonCount(0, 'game.round.canvas');
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room, ['round' => 99]))->assertConflict();
    $this->postJson('/rooms/'.$room->code.'/game/pause')->assertOk();
    $this->postJson('/rooms/'.$room->code.'/drawing/clear', drawingAction($room, ['revision' => 0]))->assertConflict();
    expect(Game::where('room_id', $room->id)->sole()->state['round']['canvas'])->toHaveCount(1);
});

it('appends normalized stroke batches idempotently and rejects malformed or excessive input', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $url = '/rooms/'.$room->code.'/drawing/stroke';
    $first = drawingStroke($room);
    $this->postJson($url, $first)->assertOk();
    $this->postJson($url, $first)->assertJsonCount(2, 'game.round.canvas.0.points');
    $second = drawingStroke($room, ['offset' => 2, 'points' => [[0.7, 0.9]]]);
    $this->postJson($url, $second)->assertJsonCount(3, 'game.round.canvas.0.points');
    $this->postJson($url, $first)->assertJsonCount(3, 'game.round.canvas.0.points');
    $this->postJson($url, drawingStroke($room, ['points' => [[0.9, 0.9]]]))->assertConflict();
    $this->postJson($url, drawingStroke($room, ['offset' => 4]))->assertConflict();
    $this->postJson($url, drawingStroke($room, ['id' => 3]))->assertConflict();
    foreach ([['points' => [[-0.1, 0.2]]], ['points' => [[1.1, 0]]], ['points' => [[0.5]]], ['points' => []], ['color' => 'url(x)'], ['width' => 13], ['points' => array_fill(0, 201, [0.1, 0.2])]] as $values) {
        $this->postJson($url, drawingStroke($room, $values))->assertUnprocessable();
    }
    $game = Game::where('room_id', $room->id)->sole();
    $state = $game->state;
    $state['round']['canvas'][0]['points'] = array_fill(0, 10000, [0.1, 0.2]);
    $game->update(['state' => $state]);
    $this->postJson($url, drawingStroke($room, ['offset' => 10000, 'points' => [[0.5, 0.5]]]))->assertUnprocessable();
});

it('undoes and clears with revisions that reject delayed drawing updates', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $url = '/rooms/'.$room->code.'/drawing/';
    $this->postJson($url.'stroke', drawingStroke($room))->assertOk();
    $this->postJson($url.'stroke', drawingStroke($room, ['id' => 2]))->assertJsonCount(2, 'game.round.canvas');
    $this->postJson($url.'undo', drawingAction($room, ['revision' => 0]))->assertJsonCount(1, 'game.round.canvas')->assertJsonPath('game.round.revision', 1);
    $this->postJson($url.'stroke', drawingStroke($room, ['id' => 2]))->assertConflict();
    $this->postJson($url.'clear', drawingAction($room, ['revision' => 1]))->assertJsonCount(0, 'game.round.canvas')->assertJsonPath('game.round.revision', 2);
    $this->postJson($url.'stroke', drawingStroke($room, ['revision' => 2]))->assertJsonCount(1, 'game.round.canvas');
    $this->postJson($url.'undo', drawingAction($room, ['revision' => 1]))->assertConflict();
});

it('renders completed large drawings without sorting their full JSON payload', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $game = Game::where('room_id', $room->id)->sole();
    $state = $game->state;
    $state['round']['canvas'] = [['id' => 1, 'color' => '#35236b', 'width' => 4, 'points' => array_fill(0, 10000, [0.1, 0.2])]];
    $state['phase'] = 'results';
    $game->update(['state' => $state, 'status' => 'finished']);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertOk()->assertJsonPath('game.phase', 'results');
});

it('shows recent guesses without leaking a successful word before revelation', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [$guesser, $two] = enterRoom($room, 'Alex');
    enterRoom($room, 'Sam');
    startDrawing($room, $one);
    $word = chooseDrawing($room, $one);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => 'girafe']))->assertOk()->assertJsonPath('game.round.guesses.0.text', 'girafe');
    $this->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => $word]))->assertOk()->assertJsonPath('game.round.guesses.1.playerId', $guesser)->assertJsonPath('game.round.guesses.1.found', true)->assertJsonPath('game.round.guesses.1.text', null)->assertJsonPath('game.round.word', null);
});

it('keeps the canvas exclusive to the screen and current artist through every phase', function (string $phase) {
    $room = openRoom();
    [$artist, $one] = enterRoom($room);
    [$guesser] = enterRoom($room, 'Alex');
    $game = startDrawing($room, $one);
    chooseDrawing($room, $one);
    $this->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room))->assertOk();
    $game->refresh();
    $state = $game->state;
    $state['phase'] = $phase;
    $state['previous_phase'] = 'drawing';
    $game->state = $state;
    $drawing = app(DrawingGame::class);
    expect($drawing->view($room, $game, null, screen: true)['round']['canvas'])->toHaveCount(1)
        ->and($drawing->view($room, $game, null)['round']['canvas'])->toBe([])
        ->and($drawing->view($room, $game, RoomPlayer::findOrFail($artist))['round']['canvas'])->toHaveCount(1)
        ->and($drawing->view($room, $game, RoomPlayer::findOrFail($guesser))['round']['canvas'])->toBe([]);
    $state['round']['artist'] = $guesser;
    $game->state = $state;
    expect($drawing->view($room, $game, RoomPlayer::findOrFail($artist))['round']['canvas'])->toBe([])
        ->and($drawing->view($room, $game, RoomPlayer::findOrFail($guesser))['round']['canvas'])->toHaveCount(1);
})->with(['drawing', 'paused', 'resuming', 'artist_missing', 'reveal', 'results']);

it('restores the artist canvas after reconnecting without exposing it to guessers', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $this->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room))->assertOk();
    $this->postJson('/rooms/'.$room->code.'/leave')->assertOk()->assertJsonCount(0, 'game.round.canvas')->assertJsonPath('game.me.word', null);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonCount(0, 'game.round.canvas');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/presence')->assertJsonCount(0, 'game.round.canvas');
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/return')->assertJsonPath('game.phase', 'resuming')->assertJsonCount(1, 'game.round.canvas');
    $this->travel(5)->seconds();
    drawingHeartbeat($room);
    $this->postJson('/rooms/'.$room->code.'/presence')->assertJsonPath('game.phase', 'drawing')->assertJsonCount(1, 'game.round.canvas');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/presence')->assertJsonCount(0, 'game.round.canvas');
});

it('synchronizes fill and eraser tools with immutable idempotent retries', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [, $two] = enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $url = '/rooms/'.$room->code.'/drawing/stroke';
    $fill = drawingStroke($room, ['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 500], [1, 10, 490], [499, 0, 500]]]);
    $this->postJson($url, $fill)->assertOk()->assertJsonPath('game.round.canvasHeight', 1000)->assertJsonPath('game.round.canvas.0.tool', 'fill')->assertJsonPath('game.round.canvas.0.spans', $fill['spans']);
    $this->postJson($url, $fill)->assertOk()->assertJsonCount(1, 'game.round.canvas');
    $this->postJson($url, [...$fill, 'spans' => [[2, 0, 500]]])->assertConflict();
    $this->postJson($url, drawingStroke($room, ['id' => 2, 'tool' => 'erase']))->assertOk()->assertJsonPath('game.round.canvas.1.tool', 'erase')->assertJsonPath('game.round.canvas.1.color', '#ffffff');
    $this->getJson('/rooms/'.$room->code.'/state')->assertOk()->assertJsonPath('game.round.canvas', []);
    $this->withSession(['plummo.screen' => $room->id])->postJson('/rooms/'.$room->code.'/screen-presence')->assertOk()->assertJsonPath('game.round.canvas.0.spans', $fill['spans'])->assertJsonPath('game.round.canvas.1.tool', 'erase');
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson($url, drawingStroke($room, ['id' => 3, 'tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 500]]]))->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $one)->postJson('/rooms/'.$room->code.'/drawing/undo', drawingAction($room, ['revision' => 0]))->assertOk()->assertJsonCount(1, 'game.round.canvas');
});

it('rejects invalid fill geometry and tool payloads', function (array $values) {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    startDrawing($room, $one);
    chooseDrawing($room, $one);
    $this->postJson('/rooms/'.$room->code.'/drawing/stroke', drawingStroke($room, $values))->assertUnprocessable();
})->with([
    [['tool' => 'unknown']],
    [['tool' => 'fill']],
    [['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[500, 0, 500]]]],
    [['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 30, 20]]]],
    [['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 501]]]],
    [['tool' => 'brush', 'spans' => [[0, 0, 500]]]],
    [['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[1, 0, 10], [0, 0, 10]]]],
    [['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 10], [0, 5, 20]]]],
    [['tool' => 'erase', 'width' => 37]],
]);

it('bounds total fill geometry and preserves the eraser under the paint prank', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    $game = startDrawing($room, $one);
    chooseDrawing($room, $one);
    $state = $game->fresh()->state;
    $state['bonuses']['effects'] = [['id' => 'paint-tools', 'kind' => 'paint', 'target' => 0, 'actorId' => 0, 'startedAt' => app(GameEngine::class)->time(), 'expiresAt' => app(GameEngine::class)->time() + 4]];
    $game->update(['state' => $state]);
    $url = '/rooms/'.$room->code.'/drawing/stroke';
    $this->postJson($url, drawingStroke($room, ['tool' => 'erase', 'width' => 36]))->assertOk()->assertJsonPath('game.round.canvas.0.color', '#ffffff');
    $this->postJson($url, drawingStroke($room, ['id' => 2, 'tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 500]]]))->assertOk()->assertJsonPath('game.round.canvas.1.color', '#f05a78');
    $state = $game->fresh()->state;
    $spans = array_map(fn ($n) => [intdiv($n, 100), ($n % 100) * 2, ($n % 100) * 2 + 1], range(0, 9999));
    $state['round']['canvas'] = [
        ['id' => 1, 'tool' => 'fill', 'spans' => $spans, 'color' => '#35236b', 'width' => 4, 'points' => [[.5, .5]]],
        ['id' => 2, 'tool' => 'fill', 'spans' => $spans, 'color' => '#35236b', 'width' => 4, 'points' => [[.5, .5]]],
    ];
    $game->update(['state' => $state]);
    $this->postJson($url, drawingStroke($room, ['id' => 3, 'tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[0, 0, 500]]]))->assertUnprocessable();
    expect($game->fresh()->state['round']['canvas'])->toHaveCount(2);
});

it('preserves the geometry and fill bounds of legacy drawing rounds', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Alex');
    $game = startDrawing($room, $one);
    chooseDrawing($room, $one);
    $game->refresh();
    $state = $game->state;
    unset($state['round']['canvas_height']);
    $game->update(['state' => $state]);
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonPath('game.round.canvasHeight', 600);
    $url = '/rooms/'.$room->code.'/drawing/stroke';
    $this->postJson($url, drawingStroke($room, ['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[300, 0, 500]]]))->assertUnprocessable();
    $this->postJson($url, drawingStroke($room, ['tool' => 'fill', 'points' => [[.5, .5]], 'spans' => [[299, 0, 500]]]))->assertOk();
});

it('awards a plural answer without leaking the word or keeping a near hint', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    [$guesser, $two] = enterRoom($room, 'Alex');
    enterRoom($room, 'Sam');
    $game = startDrawing($room, $one);
    chooseDrawing($room, $one);
    $state = $game->fresh()->state;
    $state['round']['word'] = 'Cheval';
    $game->update(['state' => $state]);
    $this->withCookie('plummo_player_'.$room->code, $two)->postJson('/rooms/'.$room->code.'/drawing/guess', drawingAction($room, ['guess' => 'CHEVAUX']))
        ->assertOk()->assertJsonPath('game.me.found', true)->assertJsonPath('game.me.near', false)
        ->assertJsonPath('game.round.guesses.0.text', null);
    expect($game->fresh()->state['round']['awards'][$guesser])->toBeGreaterThan(0);
});
