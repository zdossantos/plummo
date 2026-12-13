<?php

use App\Models\Game;
use App\Services\BonusCatalog;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);
beforeEach(fn () => $this->withCredentials());

function confessionSettings(): array
{
    return ['type' => 'confession', 'rounds' => 1, 'duration' => 15, 'intimacy' => 'light', 'packs' => [], 'bonuses' => true];
}

it('only offers attribution bonuses and requires three players', function () {
    $kinds = app(BonusCatalog::class)->legacyKinds('confession');
    expect($kinds)->toContain('dice', 'curtain', 'bolt', 'squatter', 'alphabet', 'shield')->not->toContain('stamp', 'sneeze', 'scratch');
    $room = openRoom();
    [, $one] = enterRoom($room);
    enterRoom($room, 'Jo');
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, confessionSettings())->assertUnprocessable();
    enterRoom($room, 'Sam');
    $this->withCookie('plummo_player_'.$room->code, $one)->startReadyGame($room, [...confessionSettings(), 'intimacy' => 'other'])->assertUnprocessable();
});

it('reveals every submitted confession once, rejects autosaves and stale votes, and clears texts', function () {
    $room = openRoom();
    $tokens = array_map(fn ($name) => enterRoom($room, $name)[1], ['Ari', 'Max', 'Jo']);
    $cookie = 'plummo_player_'.$room->code;
    $base = '/rooms/'.$room->code;
    $this->withCookie($cookie, $tokens[0])->startReadyGame($room, confessionSettings())->assertCreated()->assertJsonPath('game.phase', 'writing');
    $game = Game::latest('id')->firstOrFail();
    $data = ['game_id' => $game->id, 'round' => 1, 'submit' => true];
    $this->postJson($base.'/mini-write', [...$data, 'submit' => false, 'text' => 'draft'])->assertUnprocessable();
    $texts = ['first story', 'second story', ''];
    foreach ($tokens as $i => $token) {
        $r = $this->withCookie($cookie, $token)->postJson($base.'/mini-write', [...$data, 'text' => $texts[$i]])->assertOk();
        if ($i < 2) {
            $r->assertJsonPath('game.round.text', null);
        }
    }
    $seen = [];
    foreach ([1, 2] as $n) {
        $view = $this->getJson($base.'/state')->assertOk()->assertJsonPath('game.phase', 'answer')->assertJsonPath('game.round.number', $n)->assertJsonPath('game.round.total', 2)->assertJsonPath('game.round.correct', null)->json('game.round');
        $author = array_search($view['text'], $texts, true);
        expect($author)->toBeIn([0, 1])->not->toBeIn($seen);
        $seen[] = $author;
        foreach ($tokens as $i => $token) {
            $this->withCookie($cookie, $token);
            if ($i === $author) {
                continue;
            }
            $vote = quizAnswer($room, $author);
            if ($n === 2) {
                $this->postJson($base.'/answer', [...$vote, 'round' => 1])->assertConflict();
            }
            $this->postJson($base.'/answer', $vote)->assertOk();
        }
        $this->getJson($base.'/state')->assertJsonPath('game.phase', 'reveal')->assertJsonPath('game.round.correct', $author);
        $this->travel(5)->seconds();
        $this->postJson($base.'/screen-presence')->assertOk();
    }
    $this->getJson($base.'/state')->assertJsonPath('game.phase', 'results');
    expect(json_encode($game->refresh()->state))->not->toContain('first story', 'second story', 'draft"');
});

it('allows a dice attack only while guessing and leaves the confession intact', function () {
    $room = openRoom();
    $players = array_map(fn ($name) => enterRoom($room, $name), ['Ari', 'Max', 'Jo']);
    $cookie = 'plummo_player_'.$room->code;
    $base = '/rooms/'.$room->code;
    $this->withCookie($cookie, $players[0][1])->startReadyGame($room, confessionSettings())->assertCreated();
    $game = Game::latest('id')->firstOrFail();
    $state = $game->state;
    $state['bonuses']['inventory'][$players[0][0]] = [['id' => 'dice-id', 'kind' => 'dice']];
    $game->update(['state' => $state]);
    $data = ['game_id' => $game->id, 'round' => 1];
    $bonus = [...$data, 'item_id' => 'dice-id'];
    $this->postJson($base.'/bonuses', $bonus)->assertConflict();
    foreach ($players as $i => [, $token]) {
        $this->withCookie($cookie, $token)->postJson($base.'/mini-write', [...$data, 'submit' => true, 'text' => $i === 1 ? 'A secret' : ''])->assertOk();
    }
    $this->withCookie($cookie, $players[0][1])->postJson($base.'/bonuses', $bonus)->assertOk();
    $this->withCookie($cookie, $players[2][1])->getJson($base.'/state')->assertJsonPath('game.round.text', 'A secret')->assertJsonPath('game.round.correct', null);
    expect(collect($game->fresh()->state['bonuses']['effects'])->where('target', $players[2][0])->where('kind', 'dice'))->toHaveCount(1);
})->group('bonuses');
