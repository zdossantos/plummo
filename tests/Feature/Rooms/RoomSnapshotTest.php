<?php

use App\Models\RoomPlayer;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

it('skips unchanged ranking and game independently while preserving the live roster', function (string $endpoint) {
    $room = openRoom();
    [$id, $token] = enterRoom($room);
    $this->withCookie('plummo_player_'.$room->code, $token);
    $url = '/rooms/'.$room->code.'/'.$endpoint;
    $full = $this->postJson($url)->assertOk()->assertHeader('X-Plummo-Revision')
        ->assertJsonCount(1, 'room.ranking')->assertJsonStructure(['game']);
    $headers = ['X-Plummo-Revision' => $full->headers->get('X-Plummo-Revision')];
    $this->postJson($url, [], $headers)->assertOk()->assertJsonMissingPath('room.ranking')
        ->assertJsonMissingPath('game')->assertJsonPath('room.players.0.id', $id)->assertJsonStructure(['serverTime', 'me']);
    RoomPlayer::findOrFail($id)->update(['score' => 80]);
    $changed = $this->postJson($url, [], $headers)->assertOk()->assertJsonPath('room.ranking.0.score', 80)
        ->assertJsonMissingPath('game');
    $headers = ['X-Plummo-Revision' => $changed->headers->get('X-Plummo-Revision')];
    $this->startReadyGame($room, ['type' => 'quiz', 'packs' => [quizPack()], 'rounds' => 5, 'duration' => 30])->assertCreated();
    $this->postJson($url, [], $headers)->assertOk()->assertJsonPath('game.phase', 'answer')->assertJsonMissingPath('room.ranking');
    $this->postJson($url)->assertOk()->assertJsonPath('game.phase', 'answer')->assertJsonCount(1, 'room.ranking');
})->with(['presence', 'screen-presence']);
