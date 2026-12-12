<?php

use App\Models\RoomPlayer;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

it('prevents a temporary chief from keeping ownership by transferring to themselves', function () {
    $room = openRoom();
    [$owner, $original] = enterRoom($room);
    [$acting, $relay] = enterRoom($room, 'Alex');
    $url = '/rooms/'.$room->code;
    $cookie = 'plummo_player_'.$room->code;
    $this->withCookie($cookie, $original)->postJson($url.'/leave')->assertJsonPath('room.chiefId', $acting);
    $this->withCookie($cookie, $relay)->postJson($url.'/chief', ['playerId' => $acting])->assertUnprocessable()->assertJsonValidationErrors('playerId');
    $this->withCookie($cookie, $original)->postJson($url.'/return')->assertJsonPath('room.chiefId', $owner);
});

it('keeps the previous identity on the leaderboard until the player returns', function () {
    $room = openRoom();
    [$id, $token] = enterRoom($room, 'Alex');
    $url = '/rooms/'.$room->code;
    $profile = ['name' => 'Camille', 'color' => 'violet', 'accessories' => []];
    $this->withCookie('plummo_player_'.$room->code, $token)->postJson($url.'/leave')->assertOk();
    $this->patchJson($url.'/me', $profile)->assertForbidden();
    expect(RoomPlayer::findOrFail($id)->name)->toBe('Alex');
    $this->postJson($url.'/return')->assertOk();
    $this->patchJson($url.'/me', $profile)->assertOk()->assertJsonPath('me.name', 'Camille');
});

it('allows players awaiting a seat to personalize their profile', function () {
    $room = openRoom();
    [$id, $token] = enterRoom($room, 'Alex');
    RoomPlayer::findOrFail($id)->update(['waiting' => true]);
    $this->withCookie('plummo_player_'.$room->code, $token)
        ->patchJson('/rooms/'.$room->code.'/me', ['name' => 'Camille', 'color' => 'violet', 'accessories' => []])
        ->assertOk()->assertJsonPath('me.status', 'waiting')->assertJsonPath('me.name', 'Camille');
});
