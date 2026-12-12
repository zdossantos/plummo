<?php

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Str;

uses(DatabaseTransactions::class);

it('checks identity, step and expiry and never broadcasts predictions', function () {
    $this->withCredentials();
    $room = openRoom();
    [$one,$a] = enterRoom($room);
    [$two,$b] = enterRoom($room, 'Morgan');
    $id = (string) Str::uuid();
    $room->update(['party' => ['id' => $id, 'phase' => 'break', 'mode' => 'express', 'format' => 'grande', 'event' => 'oracle', 'step' => 1, 'game_ids' => [21], 'baseline' => [$one => 0, $two => 0], 'deadline' => time() + 30, 'picks' => []]]);
    $url = '/rooms/'.$room->code.'/party';
    $data = ['id' => $id, 'action' => 'extra_predict', 'game_id' => 21, 'pick' => $one];
    $this->withCookie('plummo_player_'.$room->code, $b)->postJson($url, ['game_id' => 20] + $data)->assertConflict();
    $this->postJson($url, ['pick' => 999999] + $data)->assertConflict();
    $this->postJson($url, $data)->assertOk()->assertJsonPath('room.party.pick', $one)->assertJsonMissingPath('room.party.picks');
    $this->postJson($url, $data)->assertConflict();
    $this->withCookie('plummo_player_'.$room->code, $a)->getJson('/rooms/'.$room->code.'/state')->assertJsonPath('room.party.pick', null)->assertJsonMissingPath('room.party.picks');
    $room->update(['party' => ['deadline' => time() - 1] + $room->refresh()->party]);
    $this->postJson($url, $data)->assertConflict();
});
