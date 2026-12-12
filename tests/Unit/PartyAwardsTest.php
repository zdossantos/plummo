<?php

use App\Services\PartyAwards;

it('remembers public results once, keeping neither drafts nor individual votes', function () {
    $awards = new PartyAwards;
    $round = ['phase' => 'reveal', 'number' => 1, 'scores' => [1 => 60, 2 => 0, 3 => 0], 'round' => ['entries' => [
        ['correct' => true, 'id' => 'truth', 'authors' => [2]],
        ['correct' => false, 'id' => 'fake', 'authors' => [1, 3], 'text' => 'private'],
    ], 'votes' => [2 => 'fake', 3 => 'truth'], 'drafts' => [1 => 'secret']]];
    expect($awards->record('bluff', [], ['phase' => 'writing']))->toBe([]);
    $stored = $awards->record('bluff', [], $round);
    expect(json_encode($stored))->not->toContain('secret', 'private', 'fake', 'truth')
        ->and($awards->record('bluff', $stored, $round))->toBe($stored)
        ->and($awards->best([$stored], [1, 2, 3]))->toBe([['kind' => 'bluff', 'ids' => [1, 3], 'value' => 1, 'total' => 2]])
        ->and($awards->best([$stored], [1, 2]))->toBe([]);
});

it('calculates true rank changes, shares ties and recalculates after removal', function () {
    $awards = new PartyAwards;
    $rounds = [];
    foreach ([[1 => 100, 2 => 50, 3 => 50], [1 => 100, 2 => 125, 3 => 125]] as $i => $scores) {
        $rounds = $awards->record('quiz', $rounds, ['phase' => 'reveal', 'number' => $i + 1, 'scores' => $scores]);
    }
    expect($awards->best([$rounds], [1, 2, 3]))->toBe([['kind' => 'climb', 'ids' => [2, 3], 'value' => 1, 'total' => 0]])
        ->and($awards->best([$rounds], [2, 3]))->toBe([]);
});

it('requires a real majority and keeps only the strongest proportion', function () {
    $awards = new PartyAwards;
    $rounds = [];
    foreach ([[2, 2], [3, 2], [3, 1]] as $i => $totals) {
        $rounds = $awards->record('social', $rounds, ['phase' => 'reveal', 'number' => $i + 1, 'round' => ['participants' => [1, 2, 3, 4, 5], 'totals' => [2 => $totals[0], 3 => $totals[1]], 'winners' => [2]]]);
        if ($i === 0) {
            expect($awards->best([$rounds], [1, 2, 3, 4, 5]))->toBe([]);
        }
    }
    expect($awards->best([$rounds], [1, 2, 3, 4, 5]))->toBe([['kind' => 'majority', 'ids' => [2], 'value' => 3, 'total' => 4]])
        ->and($awards->best([$rounds], [1, 3, 4, 5]))->toBe([]);
});

it('does not retain the hidden score breakdown of anonymous social rounds', function () {
    $awards = new PartyAwards;
    $history = $awards->record('social', [], ['phase' => 'reveal', 'number' => 1, 'scores' => [1 => 75, 2 => 0, 3 => 75], 'round' => ['totals' => [2 => 2, 3 => 1], 'winners' => [2]]]);
    expect($history[1]['scores'])->toBeEmpty()
        ->and($history[1]['majority'])->toBe(['ids' => [2], 'value' => 2, 'total' => 3]);
});
