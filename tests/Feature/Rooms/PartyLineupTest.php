<?php

use App\Enums\ContentType;
use App\Models\Game;
use App\Services\GameSetup;
use App\Services\PartyProgram;
use App\Services\RoomService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;

uses(DatabaseTransactions::class);

beforeEach(fn () => $this->withCredentials());

it('builds a confirmed line-up with a final wheel even without catalogue or sound', function (string $format, string $mood, int $size) {
    $room = openRoom();
    [, $token] = enterRoom($room);
    enterRoom($room, 'Jo');
    enterRoom($room, 'Lea');
    $url = '/rooms/'.$room->code.'/party';
    $party = $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson($url, ['action' => 'prepare', 'mode' => 'express', 'finale' => true, 'format' => $format, 'mood' => $mood])
        ->assertOk()->assertJsonPath('room.party.mood', $mood)->assertJsonPath('room.party.format', $format)
        ->assertJsonPath('room.party.ready', [])->json('room.party');
    $expected = array_fill(0, $size, 'mini_games');
    if (in_array($mood, ['friends', 'bonding'], true)) {
        $first = array_slice($party['program'], 0, 2);
        expect($first)->toEqualCanonicalizing(['confession', 'connection'])
            ->and(array_slice($party['trials'], 0, 2))->toBe([null, null]);
        [$expected[0], $expected[1]] = $first;
    }
    expect($party['program'])->toBe($expected)
        ->and($party['trials'])->toHaveCount($size - 1);
    foreach ($party['trials'] as $i => $trial) {
        if ($expected[$i] !== 'mini_games') {
            continue;
        }
        expect($trial)->toBeIn(PartyProgram::VISUAL)->not->toBe($party['trials'][$i - 1] ?? null);
    }
    $this->postJson($url, ['action' => 'start', 'id' => $party['id']])->assertConflict();
})->with([
    ['apero', 'chill', 3], ['apero', 'friends', 3],
    ['grande', 'chaos', 6], ['grande', 'family', 6],
    ['nuit', 'competition', 12], ['nuit', 'bonding', 12],
]);

it('rejects invalid party selections before changing the lobby', function (array $invalid) {
    $room = openRoom();
    [, $token] = enterRoom($room);
    enterRoom($room, 'Alex');
    enterRoom($room, 'Jo');
    quizPack();
    $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson('/rooms/'.$room->code.'/party', $invalid + ['action' => 'prepare', 'mode' => 'express'])
        ->assertUnprocessable()->assertJsonValidationErrors(array_key_first($invalid));
    expect($room->refresh()->party)->toBeNull();
})->with([
    [['format' => 'forever', 'mood' => 'friends']],
    [['mood' => 'unknown', 'format' => 'nuit']],
    [['format' => 'grande', 'mode' => 'coop', 'mood' => 'friends']],
]);

it('reserves fresh content once per game and favours the selected mood', function () {
    $room = openRoom();
    quizPack();
    $lineup = app(PartyProgram::class)->lineup($room, 3, 'nuit', 'competition');
    expect($lineup['program'][0])->toBe('quiz')
        ->and(array_count_values($lineup['program'])['quiz'])->toBe(1)
        ->and($lineup['program'][11])->toBe('mini_games');
});

it('plays all six events in order and starts the race only after the last break', function () {
    $room = openRoom();
    [, $host] = enterRoom($room);
    [, $guest] = enterRoom($room, 'Jo');
    [, $other] = enterRoom($room, 'Mel');
    $call = fn ($token, $body) => $this->withCookie('plummo_player_'.$room->code, $token)
        ->postJson('/rooms/'.$room->code.'/party', $body)->assertOk();
    $id = $call($host, ['action' => 'prepare', 'mode' => 'express', 'format' => 'grande', 'mood' => 'family', 'finale' => true])->json('room.party.id');
    foreach ([$guest, $other] as $token) {
        $call($token, compact('id') + ['action' => 'ready']);
    }
    $call($host, compact('id') + ['action' => 'start']);
    $wheels = [];
    for ($i = 0; $i < 140; $i++) {
        $p = $room->refresh()->party;
        if ($p['phase'] === 'awards') {
            break;
        }
        if ($p['phase'] === 'playing') {
            $game = Game::findOrFail(end($p['game_ids']));
            expect(isset($p['race']))->toBe($p['step'] === 5)
                ->and($game->settings['trials'])->toBe([$p['trials'][$p['step']] ?? $p['choice']]);
            $game->update(['state' => [...$game->state, 'deadline' => 0]]);
        } else {
            if ($p['phase'] === 'wheel') {
                expect($p['options'])->not->toContain($p['trials'][$p['step'] - 1]);
                $wheels[] = $p['step'];
            }
            $room->update(['party' => [...$p, 'deadline' => 0]]);
        }
        $room->update(['screen_seen_at' => now()]);
        app(RoomService::class)->state($room, null, true);
    }
    expect($wheels)->toBe([5])->and($p['phase'])->toBe('awards')
        ->and($p['game_ids'])->toHaveCount(6);
    $call($host, ['action' => 'rematch', 'id' => $id, 'game_id' => end($p['game_ids'])])
        ->assertJsonPath('room.party.format', 'grande')
        ->assertJsonPath('room.party.mood', 'family')
        ->assertJsonPath('room.party.ready', []);
});

it('offers only valid settings on the wheel, including an optional light confession', function () {
    $room = openRoom();
    $program = app(PartyProgram::class);
    foreach (['mini_games', 'confession', 'chain', 'connection', ...array_column(ContentType::cases(), 'value')] as $type) {
        $preset = $program->preset($type);
        $request = Request::create('/', 'POST', $preset);
        $validated = validator($preset, GameSetup::rules($request, true))->validate();
        expect(GameSetup::normalize($validated))->toBe($preset);
    }
    expect($program->options($room, 1, 'quiz'))->not->toContain('connection')
        ->and($program->options($room, 2, 'quiz'))->toContain('connection')->not->toContain('confession')
        ->and($program->options($room, 3, 'quiz'))->toContain('confession')
        ->and($program->preset('confession'))->toMatchArray(['rounds' => 1, 'duration' => 15, 'intimacy' => 'light'])
        ->and($program->lineup($room, 4, 'nuit', 'chaos')['program'])->not->toContain('confession');
});
