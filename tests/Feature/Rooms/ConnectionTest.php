<?php

use App\Models\Game;
use App\Services\BonusCatalog;
use App\Services\ConnectionGame;
use App\Services\MiniGames;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

function connectionSettings(): array
{
    return ['type' => 'connection', 'rounds' => 5, 'duration' => 20, 'variant' => 'duo', 'packs' => [], 'bonuses' => true];
}

it('requires partners and validates the variant', function () {
    $room = openRoom();
    [, $one] = enterRoom($room);
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, connectionSettings())->assertUnprocessable();
    enterRoom($room, 'Max');
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, [...connectionSettings(), 'variant' => 'invalid'])->assertUnprocessable();
});

it('keeps duo answers private until reveal and scores once despite reloads', function () {
    $room = openRoom();
    $players = array_map(fn ($name) => enterRoom($room, $name), ['Jo', 'Max']);
    $base = '/rooms/'.$room->code;
    $cookie = 'plummo_player_'.$room->code;
    $start = $this->withCookie($cookie, $players[0][1])->startReadyGame($room, connectionSettings())->assertCreated()->assertJsonPath('game.phase', 'writing')->assertJsonPath('game.round.variant', 'duo');
    $screen = fn () => app(MiniGames::class)->view($room, Game::findOrFail($start->json('game.id')), null, true)['round'];
    expect($screen())->not->toHaveKey('links');
    $question = $start->json('game.round.question');
    $data = ['game_id' => $start->json('game.id'), 'round' => 1, 'submit' => true, 'text' => 'Bicyclette'];
    $this->postJson($base.'/mini-write', [...$data, 'submit' => false])->assertUnprocessable();
    $this->postJson($base.'/mini-write', $data)->assertOk();
    $this->postJson($base.'/mini-write', $data)->assertConflict();
    $this->withCookie($cookie, $players[1][1])->getJson($base.'/state')->assertDontSee('Bicyclette')->assertJsonMissingPath('game.round.matches');
    $this->postJson($base.'/mini-write', [...$data, 'text' => 'vélo'])->assertOk()->assertJsonPath('game.phase', 'reveal')->assertSee('Bicyclette')->assertJsonPath('game.me.points', 65)->assertJsonPath('game.round.matches', [$players[0][0]]);
    $this->getJson($base.'/state')->assertDontSee('Bicyclette')->assertJsonMissingPath('game.round.matches');
    expect($screen()['links'][0])->toEqualCanonicalizing([$players[0][0], $players[1][0]]);
    expect($room->players()->sum('score'))->toEqual(130);
    $this->travel(9)->seconds();
    $next = $this->getJson($base.'/state')->assertJsonPath('game.phase', 'writing')->assertJsonPath('game.round.number', 2)->assertDontSee('Bicyclette')->assertJsonMissingPath('game.round.matches');
    expect($next->json('game.round.question'))->not->toBe($question);
    $this->postJson($base.'/mini-write', $data)->assertConflict();
});

it('allows common penalties only while writing and preserves the round clock', function () {
    expect(app(BonusCatalog::class)->legacyKinds('connection'))->toContain('shield', 'bolt', 'freeze')->not->toContain('dice', 'sneeze', 'curtain');
    $room = openRoom();
    $players = array_map(fn ($name) => enterRoom($room, $name), ['Jo', 'Max']);
    $base = '/rooms/'.$room->code;
    $cookie = 'plummo_player_'.$room->code;
    $this->withCookie($cookie, $players[0][1])->startReadyGame($room, connectionSettings())->assertCreated();
    $game = Game::where('room_id', $room->id)->firstOrFail();
    $state = $game->state;
    $state['bonuses']['inventory'][$players[0][0]] = [['id' => 'bolt-id', 'kind' => 'bolt']];
    $game->update(['state' => $state]);
    $data = ['game_id' => $game->id, 'round' => 1];
    $bonus = [...$data, 'item_id' => 'bolt-id'];
    $this->postJson($base.'/bonuses', $bonus)->assertOk();
    foreach ($players as $i => [, $token]) {
        $this->withCookie($cookie, $token)->postJson($base.'/mini-write', [...$data, 'submit' => true, 'text' => $i ? 'A' : ''])->assertOk();
        if (! $i) {
            expect(collect($game->fresh()->state['bonuses']['effects'])->where('target', $players[1][0])->where('kind', 'bolt'))->toHaveCount(1);
        }
    }
    $this->postJson($base.'/bonuses', $bonus)->assertConflict();
    expect($room->players()->sum('score'))->toEqual(0);
})->group('bonuses');

it('only identifies matching teammates in duo and ignores passes', function () {
    $game = app(ConnectionGame::class);
    $texts = [1 => 'vélo', 2 => 'bicyclette', 3 => 'bike', 4 => ''];
    expect($game->matches(1, $texts, [[1, 2], [3, 4]]))->toBe([2])
        ->and($game->matches(1, $texts, []))->toBe([2, 3])
        ->and($game->matches(4, $texts, []))->toBe([]);
});

it('lets only the chief cancel the identified game and restart from the lobby', function () {
    $room = openRoom();
    [, $chief] = enterRoom($room);
    [, $guest] = enterRoom($room, 'Max');
    $cookie = 'plummo_player_'.$room->code;
    $url = '/rooms/'.$room->code.'/game/cancel';
    $id = $this->withCookie($cookie, $chief)->startReadyGame($room, connectionSettings())->assertCreated()->json('game.id');
    $this->withCookie($cookie, $guest)->postJson($url, ['game_id' => $id])->assertForbidden();
    $this->withCookie($cookie, $chief)->postJson($url, ['game_id' => $id + 1])->assertConflict();
    $this->postJson($url, ['game_id' => $id])->assertOk()->assertJsonPath('game', null);
    $this->startReadyGame($room, [...connectionSettings(), 'duration' => 40])->assertCreated()->assertJsonPath('game.settings.duration', 40);
    $this->postJson($url, ['game_id' => $id])->assertConflict();
});
