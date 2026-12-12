<?php

use App\Models\Game;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('rotates four private prompts and drawings without leaking them on screen or crediting points', function () {
    $this->withCredentials();
    $room = openRoom();
    for ($i = 0; $i < 4; $i++) {
        [$ids[],$tokens[]] = enterRoom($room, 'J'.$i);
    }
    $cookie = 'plummo_player_'.$room->code;
    $url = '/rooms/'.$room->code.'/chain';
    $game = $this->withCookie($cookie, $tokens[0])->startReadyGame($room, ['type' => 'chain', 'packs' => [], 'rounds' => 4, 'duration' => 30, 'bonuses' => true])->assertCreated()->json('game');
    $post = fn ($i, $round, $payload) => $this->withCookie($cookie, $tokens[$i])->postJson($url, ['game_id' => $game['id'], 'round' => $round] + $payload);
    $post(0, 1, ['text' => 'Phrase 0'])->assertOk();
    $post(0, 1, ['text' => 'Fuite'])->assertConflict();
    foreach ([1, 2, 3] as $i) {
        $post($i, 1, ['text' => 'Phrase '.$i])->assertOk();
    }
    $this->getJson('/rooms/'.$room->code.'/state')->assertDontSee('Phrase 0');
    $post(1, 2, ['strokes' => [[[1001, 8]]]])->assertUnprocessable();
    $post(1, 2, ['strokes' => [[[80, 40]]]])->assertOk()->assertJsonPath('game.me.previous.text', 'Phrase 0')->assertDontSee('Phrase 1');
    foreach ([0, 2, 3] as $i) {
        $post($i, 2, ['strokes' => [[[1, 2]]]])->assertOk();
    }
    for ($i = 0; $i < 4; $i++) {
        $post($i, 3, ['text' => 'Décrit '.$i])->assertOk();
    }
    for ($i = 0; $i < 4; $i++) {
        $res = $post($i, 4, ['strokes' => [[[20, 40]]]])->assertOk();
    }
    $res->assertJsonPath('game.phase', 'reveal')->assertJsonPath('game.round.entries.2.text', 'Décrit 2')->assertJsonPath('game.round.entries.1.player', $ids[1]);
    expect($room->players()->sum('score'))->toEqual(0);
});

it('advances a chain on timeout without inventing contributions', function () {
    $this->withCredentials();
    $room = openRoom();
    for ($i = 0; $i < 4; $i++) {
        [$ids[],$tokens[]] = enterRoom($room, 'J'.$i);
    }
    $this->withCookie('plummo_player_'.$room->code, $tokens[0])->startReadyGame($room, ['type' => 'chain', 'packs' => [], 'rounds' => 4, 'duration' => 30])->assertCreated();
    $game = Game::whereRoomId($room->id)->firstOrFail();
    $game->update(['state' => [...$game->state, 'deadline' => 0]]);
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonPath('game.phase', 'drawing')->assertJsonPath('game.me.previous', null);
});

it('discards private sketches and phrases when the chief stops a chain', function () {
    $this->withCredentials();
    $room = openRoom();
    foreach (range(1, 4) as $index) {
        [, $tokens[]] = enterRoom($room, 'J'.$index);
    }
    $base = '/rooms/'.$room->code;
    $game = $this->withCookie('plummo_player_'.$room->code, $tokens[0])->startReadyGame($room, ['type' => 'chain', 'packs' => [], 'rounds' => 4, 'duration' => 30])->assertCreated()->json('game');
    $this->postJson($base.'/chain', ['game_id' => $game['id'], 'round' => 1, 'text' => 'Phrase privée'])->assertOk();
    $this->postJson($base.'/game/pause')->assertOk();
    $this->postJson($base.'/game/stop')->assertOk();
    expect(Game::findOrFail($game['id'])->state['chains'])->toBeEmpty();
});
