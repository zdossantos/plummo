<?php

use App\Models\Game;
use App\Services\PartyMemories;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(DatabaseTransactions::class);

it('confirms the current vote once as chief and retains the roster and fresh readiness', function (string $choice) {
    $this->withCredentials();
    $room = openRoom();
    [$chief,$a] = enterRoom($room);
    [$guest,$b] = enterRoom($room, 'Jo');
    [$other,$c] = enterRoom($room, 'Alex');
    $url = '/rooms/'.$room->code.'/party';
    $cookie = 'plummo_player_'.$room->code;
    $id = (string) Str::uuid();
    $room->update(['party' => ['id' => $id, 'phase' => 'awards', 'mode' => 'express', 'mood' => 'family', 'baseline' => [$chief => 0, $guest => 0, $other => 0], 'game_ids' => [31], 'missions' => false, 'finale' => false, 'target' => 900]]);
    $vote = ['action' => 'encore_vote', 'id' => $id, 'game_id' => 31, 'option' => $choice];
    $confirm = [...$vote, 'action' => 'encore_confirm'];
    $this->withCookie($cookie, $b)->postJson($url, [...$vote, 'option' => 'invalid'])->assertUnprocessable();
    $this->postJson($url, [...$vote, 'game_id' => 32])->assertConflict();
    $this->postJson($url, [...$vote, 'option' => 'stop'])->assertOk();
    $this->postJson($url, $vote)->assertOk()->assertJsonPath('room.party.poll.choice', $choice)->assertJsonMissingPath('room.party.encoreVotes');
    $this->withCookie($cookie, $a)->postJson($url, $confirm)->assertConflict();
    $this->withCookie($cookie, $c)->postJson($url, $vote)->assertOk()->assertJsonPath('room.party.poll.winner', $choice);
    $this->postJson($url, $confirm)->assertForbidden();
    $this->withCookie($cookie, $a);
    if ($choice !== 'again') {
        $this->postJson($url, [...$confirm, 'option' => 'again'])->assertConflict();
    }
    $prepared = fn () => (int) DB::table('play_counts')->where('metric', 'encore_prepared')->sum('total');
    $before = $prepared();
    $result = $this->postJson($url, $confirm)->assertOk();
    if ($choice === 'stop') {
        $result->assertJsonPath('room.party', null)->assertJsonPath('room.pointTarget', 900);
    } else {
        $result->assertJsonPath('room.party.mood', 'family')->assertJsonPath('room.party.phase', 'ready')->assertJsonPath('room.party.ready', [])->assertJsonMissingPath('room.party.poll')
            ->assertJsonCount(['last' => 1, 'express' => 3, 'again' => 6][$choice], 'room.party.program');
        $next = $result->json('room.party.id');
        $this->postJson($url, ['id' => $next, 'action' => 'start'])->assertConflict();
        if ($choice === 'last') {
            foreach ([$b, $c] as $token) {
                $this->withCookie($cookie, $token)->postJson($url, ['id' => $next, 'action' => 'ready'])->assertOk();
            }
            $this->withCookie($cookie, $a)->postJson($url, ['id' => $next, 'action' => 'start'])->assertOk();
            expect(Game::whereRoomId($room->id)->firstOrFail()->settings['rounds'])->toBe(1);
        }
    }
    $this->postJson($url, $confirm)->assertConflict();
    expect($prepared() - $before)->toBe(($choice === 'stop' ? 0 : 1));
})->with(['last', 'express', 'again', 'stop']);

it('includes the public final score from social games on my card but never the private round or a card on TV', function () {
    $room = openRoom();
    [$chief] = enterRoom($room);
    [$other] = enterRoom($room);
    $players = $room->players()->get();
    $game = Game::create(['room_id' => $room->id, 'type' => 'social', 'status' => 'finished', 'settings' => [], 'state' => ['highlights' => [1 => ['scores' => []]], 'scores' => [$chief => 130, $other => 65], 'round' => ['text' => 'never export']]]);
    $room->update(['party' => ['phase' => 'awards', 'game_ids' => [$game->id], 'baseline' => [$chief => 0, $other => 0]]]);
    $service = new PartyMemories;
    $personal = $service->view($room, $players->findOrFail($chief), false, null, $players);
    expect($personal['personal']['wins'])->toBe(1)
        ->and(json_encode($personal))->not->toContain('never export')
        ->and($service->view($room, null, true, null, $players))->not->toHaveKey('personal')
        ->and($service->view($room, null, false, null, $players))->toBe([]);
});
