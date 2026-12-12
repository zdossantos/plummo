<?php

use App\Models\Content;
use App\Models\Game;
use App\Models\Pack;
use App\Models\RoomPlayer;
use App\Models\Tag;
use App\Services\RoomService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

it('requires explicit target suspension and confirms a cooperative program only once', function () {
    $room = openRoom();
    [$chief,$token] = enterRoom($room);
    [$other,$guest] = enterRoom($room, 'Ami');
    $room->update(['point_target' => 800]);
    $url = '/rooms/'.$room->code.'/party';
    $data = ['action' => 'prepare', 'mode' => 'coop', 'missions' => true];
    $this->withCookie('plummo_player_'.$room->code, $guest)->postJson($url, $data)->assertForbidden();
    $this->withCookie('plummo_player_'.$room->code, $token)->postJson($url, $data)->assertUnprocessable();
    $id = $this->postJson($url, $data + ['suspend_target' => true])->assertOk()->assertJsonPath('room.party.phase', 'ready')->json('room.party.id');
    $this->postJson('/rooms/'.$room->code.'/game-setup', ['type' => 'quiz', 'packs' => [], 'rounds' => 5, 'duration' => 15])->assertConflict();
    $this->postJson($url, compact('id') + ['action' => 'start'])->assertConflict();
    $this->withCookie('plummo_player_'.$room->code, $guest)->postJson($url, compact('id') + ['action' => 'ready'])->assertOk();
    $this->withCookie('plummo_player_'.$room->code, $token)->postJson($url, compact('id') + ['action' => 'start'])->assertOk()->assertJsonPath('game.type', 'mini_games');
    $this->postJson($url, compact('id') + ['action' => 'start'])->assertConflict();
    expect(Game::whereRoomId($room->id)->count())->toBe(1);
    $mission = $this->postJson($url, compact('id') + ['action' => 'volunteer'])->assertOk()->json('room.party.mission');
    expect($mission)->toBeString()->not->toBeEmpty();
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonPath('room.party.mission', null);
    $this->postJson($url, compact('id') + ['action' => 'reveal'])->assertOk()->assertJsonPath('room.party.reveals.0.text', $mission);
    $game = Game::whereRoomId($room->id)->firstOrFail();
    $game->update(['status' => 'stopped']);
    $this->getJson('/rooms/'.$room->code.'/state')->assertJsonPath('room.pointTarget', 800)->assertJsonPath('room.party', null);
});

it('draws once and returns to a normal setup without changing scores', function () {
    $room = openRoom();
    [$chief,$token] = enterRoom($room);
    RoomPlayer::findOrFail($chief)->update(['score' => 51]);
    $game = Game::create(['room_id' => $room->id, 'type' => 'quiz', 'status' => 'finished', 'settings' => ['type' => 'quiz', 'rounds' => 5, 'duration' => 15, 'packs' => []], 'state' => ['phase' => 'results', 'deadline' => 0, 'scores' => [], 'number' => 5, 'round' => ['participants' => [$chief], 'awards' => [], 'answers' => [], 'payload' => ['question' => 'Test', 'choices' => [], 'correct' => 0]]]]);
    $url = '/rooms/'.$room->code.'/party';
    $data = ['action' => 'spin', 'game_id' => $game->id];
    $id = $this->withCookie('plummo_player_'.$room->code, $token)->postJson($url, $data)->assertOk()->assertJsonPath('room.party.choice', 'mini_games')->json('room.party.id');
    $this->postJson($url, $data)->assertOk()->assertJsonPath('room.party.id', $id);
    $this->postJson($url, ['action' => 'accept', 'id' => $id])->assertOk()->assertJsonPath('room.gameSetup.type', 'mini_games')->assertJsonPath('me.score', 51);
});

it('runs the confirmed program through the ceremony and resets consent for the rematch', function (string $mode, int $size) {
    $room = openRoom();
    $tokens = [];
    foreach (range(1, $size) as $i) {
        [, $tokens[]] = enterRoom($room, 'P'.$i);
    }
    if ($mode === 'express') {
        $tag = Tag::create(['name' => 'party']);
        $pack = Pack::create(['name' => 'party']);
        $pack->tags()->sync([$tag->id]);
        foreach (range(1, 10) as $i) {
            Content::create(['type' => 'social', 'published' => true, 'payload' => ['question' => 'Qui '.$i.' ?']])->tags()->sync([$tag->id]);
        }
    }
    $call = fn ($token, $body) => $this->withCookie('plummo_player_'.$room->code, $token)->postJson('/rooms/'.$room->code.'/party', $body);
    $id = $call($tokens[0], ['action' => 'prepare', 'mode' => $mode, 'finale' => true])->assertOk()->json('room.party.id');
    foreach (array_slice($tokens, 1) as $token) {
        $call($token, compact('id') + ['action' => 'ready'])->assertOk();
    }
    $call($tokens[0], compact('id') + ['action' => 'start'])->assertOk();
    if ($size === 3) {
        [$late,$guest] = enterRoom($room, 'Late');
    }
    $view = fn () => app(RoomService::class)->state($room->refresh(), null, true);
    for ($i = 0; $i < 80; $i++) {
        $p = $room->refresh()->party;
        if ($p['phase'] === 'awards') {
            break;
        }
        if ($p['phase'] === 'break') {
            expect($view()['room']['party'])->toHaveKey('interlude')->not->toHaveKey('cueSeed');
        }
        if ($p['phase'] === 'waiting') {
            $call($guest, compact('id') + ['action' => 'ready'])->assertOk();
            $call($tokens[0], compact('id') + ['action' => 'retry'])->assertOk();

            continue;
        }
        if ($p['phase'] === 'playing') {
            $game = Game::findOrFail(end($p['game_ids']));
            if (isset($late) && ! $p['step']) {
                expect($game->state['round']['participants'])->not->toContain($late);
            }
            $state = $game->state;
            if ($game->type === 'mini_games' && $state['phase'] === 'answer') {
                $participants = $state['round']['participants'];
                $successes = match (true) {
                    $mode === 'coop' && $size === 4 && $state['number'] <= 3 => $participants,
                    $mode === 'express' && $p['step'] === 0 && $state['number'] === 1 => [$participants[0]],
                    $mode === 'express' && $p['step'] === 2 && $state['number'] <= 2 => [$participants[1]],
                    default => [],
                };
                foreach ($successes as $winner) {
                    $state['round']['answers'][$winner] = ['at' => 1.0, 'choice' => $state['round']['payload']['correct']];
                }
            }
            $game->update(['state' => [...$state, 'deadline' => 0]]);
        } else {
            $room->update(['party' => [...$p, 'deadline' => 0], 'screen_seen_at' => now()->subMinute()]);
            expect(app(RoomService::class)->state($room, null)['room']['party']['phase'])->toBe($p['phase']);
        }
        $room->update(['screen_seen_at' => now()]);
        $view();
    }
    expect($p['phase'])->toBe('awards');
    if ($mode === 'coop') {
        expect($view()['room']['party']['coopWon'])->toBe($size === 4)->and($p['attempts'])->toBe(5 * $size);
    } else {
        expect($p['options'])->toHaveCount(2)->toContain($p['choice']);
        $ids = array_keys($p['baseline']);
        expect($p['race'][$ids[0]])->toBe(2)->and($p['race'][$ids[1]])->toBe(5);
        expect(array_sum($view()['room']['party']['scores']))->toBe((int) $room->players()->sum('score'));
        expect(count($p['race']))->toBe($size === 3 ? 4 : $size);
    }
    expect(Game::whereRoomId($room->id)->count())->toBe(count($p['program']));
    $body = compact('id') + ['action' => 'rematch', 'game_id' => end($p['game_ids'])];
    $prepared = fn () => (int) DB::table('play_counts')->where('metric', 'encore_prepared')->sum('total');
    $before = $prepared();
    $new = $call($tokens[0], $body)->assertOk()->assertJsonPath('room.party.ready', [])->json('room.party.id');
    expect($new)->not->toBe($id);
    $call($tokens[0], $body)->assertConflict();
    expect($prepared() - $before)->toBe(1);
})->with([['coop', 2], ['coop', 4], ['coop', 8], ['express', 3], ['express', 8]]);

it('keeps quiz consent and target suspension across a change of chief and manual pause', function () {
    quizPack();
    $room = openRoom();
    [, $first] = enterRoom($room);
    [$next, $second] = enterRoom($room, 'Noa');
    $room->update(['point_target' => 500]);
    $base = '/rooms/'.$room->code;
    $cookie = 'plummo_player_'.$room->code;
    $id = $this->withCookie($cookie, $first)->postJson($base.'/party', ['action' => 'prepare', 'mode' => 'coop', 'suspend_target' => true])
        ->assertOk()->assertJsonPath('room.party.program', ['quiz', 'mini_games'])->json('room.party.id');
    $this->withCookie($cookie, $second)->postJson($base.'/party', compact('id') + ['action' => 'ready'])->assertOk();
    $this->withCookie($cookie, $first)->postJson($base.'/party', compact('id') + ['action' => 'start'])->assertOk()->assertJsonPath('game.type', 'quiz');
    $this->postJson($base.'/chief', ['playerId' => $next])->assertOk();
    $this->postJson($base.'/game/pause')->assertForbidden();
    $this->withCookie($cookie, $second)->postJson($base.'/game/pause')->assertOk()->assertJsonPath('game.phase', 'paused');
    $this->postJson($base.'/game/resume')->assertOk()->assertJsonPath('game.phase', 'resuming');
    $this->postJson($base.'/game/stop')->assertConflict();
    $this->postJson($base.'/game/pause')->assertOk();
    $this->postJson($base.'/game/stop')->assertOk()->assertJsonPath('room.party', null)->assertJsonPath('room.pointTarget', 500);
});
