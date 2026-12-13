<?php

use App\Models\Game;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;

uses(DatabaseTransactions::class);

it('credits a rival transfer once in both standings and only reveals the adjustment after answers', function (string $type) {
    $this->withCredentials();
    $this->freezeTime();
    $room = openRoom();
    $url = '/rooms/'.$room->code;
    if ($type === 'blind_test') {
        Storage::fake('local');
        Storage::disk('local')->put('audio/test.wav', 'prepared audio');
        $this->postJson($url.'/screen-presence', ['audio_ready' => true])->assertOk();
    }
    [$first, $one] = enterRoom($room);
    [$second, $two] = enterRoom($room, 'Rival');
    $cookie = 'plummo_player_'.$room->code;
    $selection = match ($type) {
        'quiz' => ['packs' => [quizPack()]],
        'blind_test' => ['packs' => [blindPack()]],
        'mini_games' => ['trials' => ['hide']],
    };
    $this->withCookie($cookie, $one)->startReadyGame($room, [
        'type' => $type, 'rounds' => 5, 'duration' => 20, 'bonuses' => true, ...$selection,
    ])->assertCreated();
    $game = Game::where('room_id', $room->id)->sole();
    $correct = $game->state['round']['payload']['correct'];
    $this->postJson($url.'/answer', quizAnswer($room, $correct))->assertOk();
    $this->withCookie($cookie, $two)->postJson($url.'/answer', quizAnswer($room, $correct === 0 ? 1 : 0))
        ->assertOk()->assertJsonPath("game.scores.$first", 100);

    $this->travel(4)->seconds();
    $this->postJson($url.'/presence')->assertOk()->assertJsonPath('game.round.number', 2);
    $state = $game->refresh()->state;
    $state['bonuses']['rivals'][] = ['kind' => 'duel', 'source' => $second, 'target' => $first, 'remaining' => 1];
    $game->update(['state' => $state]);
    $correct = $state['round']['payload']['correct'];
    $this->postJson($url.'/answer', quizAnswer($room, $correct))->assertOk()
        ->assertJsonPath('game.round.awards', [])->assertJsonPath('game.round.bonusDeltas', []);
    $this->withCookie($cookie, $one)->postJson($url.'/answer', quizAnswer($room, $correct === 0 ? 1 : 0))
        ->assertOk()->assertJsonPath('game.phase', 'reveal')
        ->assertJsonPath('game.me.points', -20)
        ->assertJsonPath("game.round.awards.$second", 120)
        ->assertJsonPath("game.round.bonusDeltas.$first", -20)
        ->assertJsonPath("game.round.bonusDeltas.$second", 20);
    $this->postJson($url.'/screen-presence')->assertOk()
        ->assertJsonPath("game.round.bonusDeltas.$first", -20)
        ->assertJsonPath("game.scores.$first", 80)
        ->assertJsonPath("game.scores.$second", 120);
    expect($room->players()->findOrFail($first)->score)->toBe(80)
        ->and($room->players()->findOrFail($second)->score)->toBe(120)
        ->and($game->refresh()->state['bonuses']['rivals'])->toBe([]);
})->with(['quiz', 'blind_test', 'mini_games'])->group('bonuses');

it('rejects an eliminated choice on the server without using up the answer', function (string $type) {
    $this->withCredentials();
    $room = openRoom();
    [$id, $token] = enterRoom($room);
    enterRoom($room, 'Rival');
    $selection = $type === 'quiz' ? ['packs' => [quizPack()]] : ['trials' => ['hide']];
    $this->withCookie('plummo_player_'.$room->code, $token)->startReadyGame($room, [
        'type' => $type, 'rounds' => 5, 'duration' => 20, 'bonuses' => true, ...$selection,
    ])->assertCreated();
    $game = Game::where('room_id', $room->id)->sole();
    $state = $game->state;
    $correct = $state['round']['payload']['correct'];
    $eliminated = $correct === 0 ? 1 : 0;
    $state['bonuses']['eliminated'][$id] = [$eliminated];
    $game->update(['state' => $state]);
    $this->postJson('/rooms/'.$room->code.'/answer', quizAnswer($room, $eliminated))->assertConflict();
    $this->postJson('/rooms/'.$room->code.'/answer', quizAnswer($room, $correct))->assertOk();
})->with(['quiz', 'mini_games'])->group('bonuses');
