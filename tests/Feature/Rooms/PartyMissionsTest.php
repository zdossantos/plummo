<?php

use App\Models\RoomPlayer;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

beforeEach(function () {
    $this->withCredentials();
    $this->room = openRoom();
    [$this->chief, $this->host] = enterRoom($this->room, 'Milo');
    [$this->owner, $this->author] = enterRoom($this->room, 'Sam');
    [, $this->peer] = enterRoom($this->room, 'Alice');
    $this->callParty = fn ($token, $action, $body = []) => $this->withCookie('plummo_player_'.$this->room->code, $token)
        ->postJson('/rooms/'.$this->room->code.'/party', ['id' => $this->room->refresh()->party['id'] ?? null, 'action' => $action] + $body);
    ($this->callParty)($this->host, 'prepare', ['mode' => 'coop', 'missions' => true])->assertOk();
    ($this->callParty)($this->peer, 'ready')->assertOk();
    ($this->callParty)($this->author, 'ready')->assertOk();
    ($this->callParty)($this->host, 'start')->assertOk();
});

it('keeps the assigned partner private, stable and anonymous after removal', function () {
    $call = $this->callParty;
    $secret = $call($this->author, 'volunteer')->assertOk()->json('room.party.mission');
    expect($secret)->toMatch('/Milo|Alice/')->not->toContain('Sam');
    $call($this->author, 'volunteer')->assertJsonPath('room.party.mission', $secret);
    $this->getJson('/rooms/'.$this->room->code.'/state')->assertJsonMissingPath('room.party.private')->assertJsonPath('room.party.reveals', []);
    $call($this->author, 'reveal')->assertJsonPath('room.party.reveals.0.text', $secret);
    $target = str_contains($secret, 'Milo') ? 'Milo' : 'Alice';
    RoomPlayer::whereRoomId($this->room->id)->whereName($target)->update(['left_at' => now(), 'removed_at' => now()]);
    $this->withSession(['plummo.screen' => $this->room->id])->postJson('/rooms/'.$this->room->code.'/screen-presence')
        ->assertOk()->assertJsonPath('room.party.reveals', []);
    $replacement = $call($this->author, 'volunteer')->assertOk()->assertJsonPath('room.party.reveals', [])->json('room.party.mission');
    expect($replacement)->not->toContain($target)->toContain($target === 'Milo' ? 'Alice' : 'Milo');
});

it('accepts one blind vote per peer after a voluntary reveal at the awards, without changing scores', function (string $first, string $last, string $result) {
    $call = $this->callParty;
    $secret = $call($this->author, 'volunteer')->assertOk()->json('room.party.mission');
    $vote = ['owner' => $this->owner, 'verdict' => $first];
    $call($this->host, 'mission_vote', $vote)->assertConflict();
    $this->room->update(['party' => [...$this->room->refresh()->party, 'phase' => 'awards']]);
    $call($this->host, 'mission_vote', $vote)->assertConflict();
    $call($this->author, 'reveal')->assertOk()->assertJsonPath('room.party.reveals.0.text', $secret);
    $call($this->author, 'mission_vote', $vote)->assertConflict();
    $call($this->host, 'mission_vote', [...$vote, 'verdict' => 'bad'])->assertUnprocessable();
    $call($this->host, 'mission_vote', $vote)->assertOk()
        ->assertJsonMissingPath('room.party.ballots')
        ->assertJsonPath('room.party.reveals.0.canVote', false)
        ->assertJsonPath('room.party.reveals.0.result', null);
    $call($this->host, 'mission_vote', $vote)->assertConflict();
    $call($this->peer, 'mission_vote', [...$vote, 'verdict' => $last])->assertOk()
        ->assertJsonPath('room.party.reveals.0.result', $result);
    $this->getJson('/rooms/'.$this->room->code.'/state')->assertJsonMissingPath('room.party.ballots')
        ->assertJsonPath('room.party.reveals', []);
    $this->withSession(['plummo.screen' => $this->room->id])->postJson('/rooms/'.$this->room->code.'/screen-presence')
        ->assertOk()->assertJsonMissingPath('room.party.ballots')->assertJsonPath('room.party.reveals.0.result', $result);
    expect((int) $this->room->players()->sum('score'))->toBe(0);
})->with([
    ['yes', 'pass', 'won'],
    ['yes', 'no', 'undecided'],
    ['pass', 'pass', 'undecided'],
    ['no', 'no', 'missed'],
]);
