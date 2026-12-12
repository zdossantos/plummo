<?php

use App\Services\PartyAwards;
use App\Services\PartyEncore;

it('displays totals and my choice only, recomputing the majority after departures', function () {
    $votes = [1 => 'last', 2 => 'last', 3 => 'stop', 4 => 'again'];
    $ballot = PartyEncore::summary($votes, [1, 2, 3], 3);
    expect($ballot)->toBe(['totals' => ['last' => 2, 'express' => 0, 'again' => 0, 'stop' => 1], 'count' => 3, 'choice' => 'stop', 'winner' => 'last'])
        ->and(PartyEncore::summary($votes, [1, 3], null)['winner'])->toBeNull()
        ->and(PartyEncore::summary($votes, [1, 3], null)['choice'])->toBeNull()
        ->and(PartyEncore::summary($votes, [1, 2, 3, 4], 4)['winner'])->toBeNull();
});

it('counts personal podiums including ties and recognises the best streak without using private data', function () {
    $games = [[1 => 4, 2 => 2], [1 => 8, 2 => 8], [], [1 => 50, 2 => 30]];
    $awards = new PartyAwards;
    expect($awards->personal($games, [1, 2], 1))->toMatchArray(['wins' => 3, 'streak' => 2, 'seconds' => 0, 'title' => 'streak'])
        ->and($awards->personal($games, [1, 2], 2))->toMatchArray(['wins' => 1, 'streak' => 1, 'seconds' => 2, 'title' => 'silver'])
        ->and($awards->personal($games, [2], 2)['wins'])->toBe(0);
});

it('offers only a single round and stop for a pair of cooperative players', function () {
    $poll = PartyEncore::summary([1 => 'express', 2 => 'express'], [1, 2], 2, 'coop');
    expect($poll['totals'])->toBe(['last' => 0, 'stop' => 0])
        ->and($poll['winner'])->toBeNull()
        ->and($poll['choice'])->toBeNull();
});

it('recognises a late first win only after two real defeats with a stable roster', function () {
    $awards = new PartyAwards;
    $lost = [1 => 0, 2 => 10, 3 => 8];
    $won = [1 => 20, 2 => 10, 3 => 8];
    expect($awards->personal([$lost, $lost, $won], [1, 2, 3], 1)['title'])->toBe('diesel')
        ->and($awards->personal([$lost, [], $won], [1, 2, 3], 1)['title'])->toBe('winner')
        ->and($awards->personal([$lost, $lost, $won], [1], 1)['title'])->toBe('team')
        ->and($awards->personal([$lost, [1 => 1, 2 => 2], $won], [1, 2, 3], 1)['title'])->not->toBe('diesel');
});

it('collects only earned public distinctions without a partner id, guess or private vote', function () {
    $awards = new PartyAwards;
    $public = ['oracle' => [1 => 2, 2 => 2, 3 => 8], 'duelStars' => [1 => 2], 'tandem' => [1, 2], 'rivals' => [1, 3],
        'picks' => [1 => 'secret'], 'encoreVotes' => [1 => 'stop']];
    expect($awards->distinctions($public, [1, 2, 3], 1))->toBe(['star', 'tandem', 'rival'])
        ->and($awards->distinctions($public, [1, 2], 1))->toBe(['star', 'tandem', 'oracle'])
        ->and($awards->distinctions($public, [1, 3], 1))->toBe(['star', 'rival'])
        ->and($awards->distinctions($public, [2, 3], 1))->toBe([])
        ->and($awards->distinctions(['oracle' => [1 => 0], 'duelStars' => [1 => 1]], [1, 2], 1))->toBe([]);
});
