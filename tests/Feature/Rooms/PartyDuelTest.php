<?php

use App\Services\PartyDuel;
use App\Services\RoomService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Str;

uses(DatabaseTransactions::class);

it('checks the room, game, clock, roles and one submission per person in a quick duel', function () {
    $room = openRoom();
    [$a, $host] = enterRoom($room);
    [$b, $rival] = enterRoom($room, 'Ana');
    [$c, $spectator] = enterRoom($room, 'Luc');
    $id = (string) Str::uuid();
    $p = ['id' => $id, 'game_ids' => [12], 'phase' => 'break', 'mode' => 'express', 'format' => 'apero',
        'mood' => 'competition', 'program' => ['quiz', 'bluff', 'mini_games'], 'step' => 0, 'missions' => false,
        'deadline' => microtime(true) + 10, 'baseline' => [$a => 0, $b => 0, $c => 0]];
    (new PartyDuel)->schedule($p, $p['baseline'], $p['baseline']);
    $p['duel'] = ['kind' => 'math', 'twist' => 'silent', 'pair' => [$a, $b], 'stage' => 'predict',
        'players' => [$a, $b, $c], 'picks' => [], 'answers' => [], 'reason' => 'close'];
    $room->update(['party' => $p, 'screen_seen_at' => now()]);
    $this->withCredentials();
    $send = fn ($token, $stage, $pick, $game = 12, $party = null) => $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson('/rooms/'.$room->code.'/party', [
            'id' => $party ?? $id, 'game_id' => $game, 'action' => 'duel', 'stage' => $stage, 'pick' => $pick,
        ]);
    $send($spectator, 'predict', $a, 11)->assertConflict();
    $send($spectator, 'predict', $a, 12, (string) Str::uuid())->assertConflict();
    $send($spectator, 'play', 0)->assertConflict();
    $send($spectator, 'predict', $c)->assertConflict();
    $send($rival, 'predict', $a)->assertConflict();
    $send($spectator, 'predict', $a)->assertOk()->assertJsonPath('room.party.duel.mine', $a);
    $send($spectator, 'predict', $b)->assertConflict();
    $room->update(['party' => [...$room->refresh()->party, 'deadline' => 0]]);
    $state = app(RoomService::class)->state($room);
    expect($state['room']['party']['duel'])->not->toHaveKeys(['solution', 'picks', 'answers']);
    $send($spectator, 'play', 0)->assertConflict();
    $send($rival, 'play', 16)->assertConflict();
    $send($host, 'play', 0)->assertOk()->assertJsonPath('room.party.duel.mine', 0);
    $send($host, 'play', 0)->assertConflict();
    $send($rival, 'play', 1)->assertOk()->assertJsonMissingPath('room.party.duel.answers')
        ->assertJsonPath('room.party.duel.stage', 'result');
    $room->refresh();
    $send($rival, 'play', 3)->assertConflict();
    $state = app(RoomService::class)->state($room);
    expect($state['room']['party']['duel']['stage'])->toBe('result')
        ->and($room->players()->sum('score'))->toEqual(0);
});

it('plays a direct duel from the lobby with two confirmations and restores the lobby', function () {
    $room = openRoom();
    [$a, $host] = enterRoom($room);
    [$b, $rival] = enterRoom($room, 'Ana');
    $room->update(['screen_seen_at' => now(), 'point_target' => 500]);
    $this->withCredentials();
    $send = fn ($token, $action, $extra = []) => $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson('/rooms/'.$room->code.'/party', compact('action') + $extra);
    $options = ['option' => 'math', 'owner' => $b];
    $send($rival, 'challenge', $options)->assertForbidden();
    $send($host, 'challenge', ['option' => 'unknown'] + $options)->assertUnprocessable();
    $send($host, 'challenge', ['owner' => $a] + $options)->assertConflict();
    $proposal = $send($host, 'challenge', $options)->assertOk()->assertJsonPath('room.party.phase', 'ready')
        ->assertJsonPath('room.party.rivals', [$a, $b])->assertJsonMissingPath('room.party.duel');
    $id = ['id' => $proposal->json('room.party.id')];
    $send($host, 'challenge', $options)->assertConflict();
    $send($host, 'start', $id)->assertConflict();
    $send($rival, 'ready', $id)->assertOk();
    $send($host, 'start', $id)->assertOk()->assertJsonPath('room.party.duel.kind', 'math');
    $tick = function () use ($room) {
        $room->update(['party' => [...$room->refresh()->party, 'deadline' => 0]]);

        return app(RoomService::class)->state($room)['room']['party'];
    };
    expect($tick()['duel'])->not->toHaveKey('solution');
    $answer = $id + ['stage' => 'play', 'pick' => 0];
    $send($host, 'duel', $answer + ['game_id' => 25])->assertConflict();
    $send($host, 'duel', $answer)->assertOk();
    $send($rival, 'duel', $answer)->assertOk()->assertJsonPath('room.party.duel.stage', 'result');
    expect($tick())->toBeNull()->and($room->point_target)->toBe(500)
        ->and($room->players()->sum('score'))->toEqual(0);
    $next = $send($host, 'challenge', ['option' => 'random'] + $options)->assertOk();
    $send($rival, 'ready', $id)->assertConflict();
    $send($host, 'cancel', ['id' => $next->json('room.party.id')])->assertOk()->assertJsonPath('room.party', null);
});

it('plays a two-player series without repeats, stale answers or room points', function (bool $sweep) {
    $room = openRoom();
    [$a, $host] = enterRoom($room);
    [$b, $rival] = enterRoom($room, 'Ana');
    $room->update(['screen_seen_at' => now()]);
    $this->withCredentials();
    $send = fn ($token, $action, $extra = []) => $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson('/rooms/'.$room->code.'/party', compact('action') + $extra);
    $id = $send($host, 'challenge', ['option' => 'series', 'owner' => $b])->assertOk()->json('room.party.id');
    $send($rival, 'ready', compact('id'))->assertOk();
    $send($host, 'start', compact('id'))->assertOk();
    $tick = function () use ($room) {
        $room->update(['party' => [...$room->refresh()->party, 'deadline' => 0]]);

        return app(RoomService::class)->state($room)['room']['party'];
    };
    $kinds = [];
    for ($round = 1; $round <= ($sweep ? 2 : 3); $round++) {
        $play = $tick()['duel'];
        expect($play['round'])->toBe($round)->and($play['kind'])->not->toBeIn($kinds)
            ->and($play)->not->toHaveKey('solution');
        $kinds[] = $play['kind'];
        $state = $room->refresh()->party;
        $state['duel']['go'] = 0;
        $room->update(['party' => $state]);
        $pick = $state['duel']['solution'];
        $data = compact('id', 'round', 'pick') + ['stage' => 'play'];
        if ($round > 1) {
            $send($host, 'duel', ['round' => $round - 1] + $data)->assertConflict();
        }
        $send(! $sweep && $round === 2 ? $rival : $host, 'duel', $data)->assertOk();
        $result = $tick();
        expect($result['duel']['stage'])->toBe('result')
            ->and($result['duelStars'][$a])->toBe($sweep ? $round : ($round === 3 ? 2 : 1));
        if ($round === ($sweep ? 2 : 3)) {
            expect($result['duel']['champion'])->toBe($a);
        }
        $next = $tick();
    }
    expect($next)->toBeNull()->and($room->players()->sum('score'))->toEqual(0);
})->with([true, false]);

it('settles a slow series on stars after the last unanswered challenge', function (int $stars, ?int $champion) {
    $duel = new PartyDuel;
    $p = ['rivals' => [1, 2], 'duelKinds' => ['math', 'odd'], 'duelStars' => [2 => $stars]];
    $duel->beginSeriesRound($p, 0);
    $duel->advance($p, [1, 2], 7);
    $duel->advance($p, [1, 2], 17);
    expect($p['duel']['finished'])->toBeTrue()
        ->and($p['duel']['champion'])->toBe($champion);
})->with([[0, null], [1, 2]]);
