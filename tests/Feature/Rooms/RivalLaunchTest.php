<?php

use App\Models\Game;
use App\Services\BonusDistribution;
use App\Services\GameBonuses;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class)->group('bonuses');

function launchTable(string $kind, string $other = 'shield'): array
{
    test()->withCredentials();
    test()->freezeTime();
    $room = openRoom();
    [$first, $one] = enterRoom($room);
    [$leader, $two] = enterRoom($room, 'Rival');
    $tokens = [$first => $one, $leader => $two];
    if ($kind === 'bounty') {
        [$third, $three] = enterRoom($room, 'Autre');
        $tokens[$third] = $three;
    }
    $cookie = 'plummo_player_'.$room->code;
    test()->withCookie($cookie, $one)->startReadyGame($room, [
        'type' => 'quiz', 'packs' => [quizPack()], 'rounds' => 5, 'duration' => 30, 'bonuses' => true,
    ])->assertCreated();
    $game = Game::where('room_id', $room->id)->sole();
    $state = $game->state;
    $state['scores'][$first] = 100;
    $state['scores'][$leader] = 500;
    $room->players()->whereKey($first)->update(['score' => 100]);
    $room->players()->whereKey($leader)->update(['score' => 500]);
    $state['bonuses']['streaks'][$leader] = 2;
    $state['bonuses']['inventory'][$first] = [['id' => 'first', 'kind' => $kind]];
    $state['bonuses']['inventory'][$leader] = [['id' => 'leader', 'kind' => $other]];
    $game->update(['state' => $state]);
    $play = fn (int $id, ?string $item = null) => test()->withCookie($cookie, $tokens[$id])
        ->postJson('/rooms/'.$room->code.'/bonuses', [
            'game_id' => $game->id, 'round' => 1, 'item_id' => $item ?? ($id === $first ? 'first' : 'leader'),
        ]);

    return [$game, $first, $leader, $play, $room, $tokens];
}

it('records each accepted scoring object for the right player and rejects replay', function (string $kind, bool $self, int $remaining) {
    [$game, $first, $leader, $play] = launchTable($kind);
    $play($first)->assertOk()->assertJsonPath('game.bonuses.launches.0.kind', $kind)
        ->assertJsonPath('game.bonuses.inventory', [])->assertJsonMissingPath('game.bonuses.rivals');
    $play($first)->assertConflict();
    expect($game->refresh()->state['bonuses']['rivals'])->toEqual([[
        'kind' => $kind, 'source' => $first, 'target' => $self ? $first : $leader, 'remaining' => $remaining,
    ]]);
})->with([
    ['bomb', false, 1], ['magnet', false, 1], ['jackpot', true, 3], ['wager', false, 1],
    ['vampire', false, 3], ['shell', true, 1], ['breaker', false, 1], ['second_life', true, 1],
    ['comeback', true, 1], ['heist', false, 1], ['revenge', false, 1], ['all_in', true, 1],
    ['insurance', true, 1], ['duel', false, 1], ['bounty', false, 1],
]);

it('removes precisely the leader item and only grants it to a thief', function (string $kind) {
    [$game, $first, $leader, $play] = launchTable($kind, 'bomb');
    $play($first)->assertOk();
    $b = $game->refresh()->state['bonuses'];
    expect($b['inventory'][$leader])->toBe([])
        ->and(array_column($b['inventory'][$first], 'kind'))->toBe($kind === 'steal' ? ['bomb'] : []);
})->with(['confiscate', 'steal']);

it('privately eliminates exactly two wrong choices and refuses a forged selection', function () {
    [$game, $first, $leader, $play, $room, $tokens] = launchTable('fifty');
    $removed = $play($first)->assertOk()->assertJsonCount(2, 'game.bonuses.eliminated')->json('game.bonuses.eliminated');
    expect(array_unique($removed))->toHaveCount(2)->not->toContain($game->state['round']['payload']['correct']);
    $url = '/rooms/'.$room->code;
    $this->postJson($url.'/answer', quizAnswer($room, $removed[0]))->assertConflict();
    $this->withCookie('plummo_player_'.$room->code, $tokens[$leader])->postJson($url.'/presence')->assertOk()
        ->assertJsonPath('game.bonuses.eliminated', []);
    $this->postJson($url.'/screen-presence')->assertOk()->assertJsonPath('game.bonuses.eliminated', []);
});

it('blocks leader offense with circuit but leaves defense available', function () {
    [$game, $first, $leader, $play] = launchTable('circuit', 'bomb');
    $state = $game->state;
    $state['bonuses']['inventory'][$leader][] = ['id' => 'defense', 'kind' => 'shield'];
    $game->update(['state' => $state]);
    $play($first)->assertOk();
    $play($leader)->assertConflict();
    $play($leader, 'defense')->assertOk()->assertJsonPath('game.bonuses.inventory.0.kind', 'bomb');
});

it('resolves traps and defenses without recursively launching a returned attack', function (string $kind, array $expected) {
    [$game, $first, $leader, $play] = launchTable($kind, 'bomb');
    $play($first)->assertOk();
    $play($leader)->assertOk();
    $b = $game->refresh()->state['bonuses'];
    $actual = [];
    foreach ($b['rivals'] ?? [] as $effect) {
        $actual[] = [$effect['kind'], $effect['target'] === $first ? 'first' : 'leader'];
    }
    expect($actual)->toEqualCanonicalizing($expected);
})->with([
    ['shield', []],
    ['shell', [['shell', 'first']]],
    ['boomerang', [['bomb', 'leader']]],
    ['sabotage', [['bomb', 'leader']]],
    ['karma', [['bomb', 'first'], ['penalty', 'leader']]],
    ['mine', [['bomb', 'first'], ['penalty', 'leader']]],
]);

it('copies a personal bonus exactly once through reflect', function () {
    [$game, $first, $leader, $play] = launchTable('reflect', 'insurance');
    $play($first)->assertOk();
    $play($leader)->assertOk();
    $effects = $game->refresh()->state['bonuses']['rivals'];
    expect(array_column($effects, 'kind'))->toBe(['insurance', 'insurance'])
        ->and(array_column($effects, 'target'))->toEqualCanonicalizing([$first, $leader]);
});

it('intercepts a leader gift without replacing the recipients own gift', function () {
    [$game, $first, $leader, $play] = launchTable('pickpocket', 'pinata');
    $play($first)->assertOk();
    $play($leader)->assertOk();
    $b = $game->refresh()->state['bonuses'];
    expect($b['inventory'][$leader])->toBe([])
        ->and(array_unique(array_column($b['inventory'][$first], 'id')))->toHaveCount(2);
});

it('charges the poisoned gift on use only and only once', function () {
    [$game, $first, $leader, $play, $room, $tokens] = launchTable('poison', 'pinata');
    $play($first)->assertOk();
    $this->partialMock(BonusDistribution::class)->shouldReceive('choose')->andReturn('shield');
    $gift = $play($leader)->assertOk()->json('game.bonuses.inventory.0.id');
    expect($game->refresh()->state['bonuses']['rivals'] ?? [])->toBe([]);
    $play($leader, $gift)->assertOk();
    $play($leader, $gift)->assertConflict();
    $wrong = $game->state['round']['payload']['correct'] === 0 ? 1 : 0;
    foreach ($tokens as $token) {
        $this->withCookie('plummo_player_'.$room->code, $token)->postJson('/rooms/'.$room->code.'/answer', quizAnswer($room, $wrong))->assertOk();
    }
    expect($game->refresh()->state['scores'][$leader])->toBe(475)
        ->and($room->players()->findOrFail($leader)->score)->toBe(475);
});

it('preserves a leader attack when there is no eligible target', function (string $reason) {
    [$game, $first, $leader, $play] = launchTable('magnet');
    $state = $game->state;
    match ($reason) {
        'tie' => $state['scores'][$first] = 500,
        'immune' => $state['bonuses']['immune'] = $leader,
        'already hit' => $state['bonuses']['crown'] = $leader,
    };
    $game->update(['state' => $state]);
    $play($first)->assertConflict();
    expect($game->refresh()->state['bonuses']['inventory'][$first])->toBe($state['bonuses']['inventory'][$first]);
})->with(['tie', 'immune', 'already hit']);

it('does not let a player wait for their own answer before activating an insurance policy', function () {
    [$game, $first, , $play, $room] = launchTable('insurance');
    $this->postJson('/rooms/'.$room->code.'/answer', quizAnswer($room, 0))->assertOk()
        ->assertJsonPath('game.bonuses.inventory.0.canUse', false);
    $play($first)->assertConflict();
    expect($game->refresh()->state['bonuses']['inventory'][$first][0]['kind'])->toBe('insurance');
});

it('protects stored defenses from theft and preserves the attacking item', function (string $kind) {
    [$game,$first,,$play] = launchTable($kind, 'shield');
    $play($first)->assertConflict();
    expect($game->refresh()->state['bonuses']['inventory'][$first][0]['kind'])->toBe($kind);
})->with(['steal', 'confiscate']);

it('announces the target and protects the crown for one further round', function () {
    [$game,$first,$leader,$play] = launchTable('magnet');
    $play($first)->assertOk()->assertJsonPath('game.bonuses.launches.0.targetId', $leader);
    $state = $game->refresh()->state;
    $state['number'] = 2;
    $service = app(GameBonuses::class);
    $state = $service->transition($game, $state, 'active');
    expect($state['bonuses']['immune'])->toBe($leader);
    $game->state = $state;
    $state['number'] = 3;
    expect($service->transition($game, $state, 'active')['bonuses']['immune'])->toBeNull();
});

it('recovers obsolete cards when the last round begins in a tie', function () {
    [$game,$first,$leader] = launchTable('magnet');
    $state = $game->state;
    $state['scores'][$first] = $state['scores'][$leader];
    $state['number'] = 5;
    $state['bonuses']['inventory'][$leader] = [['kind' => 'jackpot', 'id' => 'obsolete']];
    $next = app(GameBonuses::class)->transition($game, $state, 'active');
    foreach ([$first, $leader] as $id) {
        expect($next['bonuses']['inventory'][$id][0]['kind'])->toBe('fifty');
    }
});

it('never rerolls the same fifty on a reflected copy', function () {
    [$game,$first,$leader,$play] = launchTable('reflect', 'fifty');
    $state = $game->state;
    $state['bonuses']['inventory'][$first][] = ['id' => 'original', 'kind' => 'fifty'];
    $game->update(['state' => $state]);
    $play($first)->assertOk();
    $removed = $play($first, 'original')->assertOk()->json('game.bonuses.eliminated');
    $play($leader)->assertOk();
    $b = $game->refresh()->state['bonuses'];
    expect($b['eliminated'][$first])->toBe($removed)->and($b['traps']['reflect'][$first])->toBe($first);
});

it('converts an obsolete pending item without leaking poison on the last round', function () {
    [$game, $first, $leader, , $room] = launchTable('shield');
    $state = $game->state;
    $state['number'] = 5;
    $state['bonuses']['inventory'][$first][] = ['id' => 'two', 'kind' => 'bomb'];
    $state['bonuses']['pending'][$first] = ['id' => 'held', 'kind' => 'jackpot', 'poisoned' => true];
    $service = app(GameBonuses::class);
    $game->state = $service->transition($game, $state, 'active');
    expect($game->state['bonuses']['pending'][$first])->toBe(['id' => 'held', 'kind' => 'fifty', 'poisoned' => true])
        ->and($service->view($game, $room->players()->findOrFail($first), false)['pending'])->toBe(['id' => 'held', 'kind' => 'fifty']);
});

it('removes traps belonging to departed players without resetting valid traps', function () {
    [$game, $first, $leader] = launchTable('bomb');
    $state = $game->state;
    $state['excluded'] = [99999999];
    $state['bonuses']['traps'] = [
        'poison' => [$first => 99999999, $leader => $first],
        'mine' => [99999999 => 99999999],
        'sabotage' => [99999999 => $first],
    ];
    $result = app(GameBonuses::class)->transition($game, $state, 'active');
    expect($result['bonuses']['traps'])->toBe(['poison' => [$leader => $first]]);
});

it('decodes the game state once when projecting two private cards', function () {
    [$game, $first, , , $room] = launchTable('fifty');
    $state = $game->state;
    $state['bonuses']['inventory'][$first][] = ['id' => 'two', 'kind' => 'bomb'];
    $projection = new class extends Game
    {
        public int $reads = 0;

        public function getAttribute($key): mixed
        {
            if ($key === 'state') {
                $this->reads++;
            }

            return parent::getAttribute($key);
        }
    };
    $projection->setRawAttributes($game->getAttributes());
    $projection->state = $state;
    $view = app(GameBonuses::class)->view($projection, $room->players()->findOrFail($first), false);
    expect(array_column($view['inventory'], 'canUse'))->toBe([true, true])
        ->and($projection->reads)->toBe(1);
});
