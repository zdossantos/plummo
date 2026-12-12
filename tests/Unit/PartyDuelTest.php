<?php

use App\Services\PartyDuel;

it('pairs the lead-swappers ahead of a closer static pair and protects private answers', function () {
    $duels = new PartyDuel;
    $p = ['step' => 2, 'mood' => 'friends', 'baseline' => [1 => 500, 2 => 0, 3 => 0]];
    $duels->schedule($p, [1 => 650, 2 => 130, 3 => 80], [1 => 660, 2 => 180, 3 => 80]);
    expect($p['duel']['pair'])->toBe([1, 2]);
    $p['duel']['kind'] = 'math';
    $p['duel']['twist'] = 'silent';
    $duels->submit($p, 3, 'predict', 1, 1);
    $duels->advance($p, [1, 2, 3], 10);
    $answer = $p['duel']['solution'];
    $duels->submit($p, 1, 'play', $answer, 12);
    $duels->submit($p, 2, 'play', $answer, 13);
    $view = $p;
    $duels->project($view, 3, [1, 2, 3]);
    expect($view['duel'])->not->toHaveKeys(['picks', 'answers', 'solution'])
        ->and($view['duel']['mine'])->toBeNull();
    $duels->advance($p, [1, 2, 3], 19);
    expect($p['duel']['winners'])->toBe([1])->and($p['oracle'])->toBe([3 => 1])
        ->and($p['duelStars'])->toBe([1 => 1]);
    expect($duels->advance($p, [1, 2, 3], 23))->toBeFalse()
        ->and($p)->not->toHaveKey('duel')->and($p['oracle'])->toBe([3 => 1]);
});

it('resolves each game, never discloses a live solution and counts false starts as misses', function (string $kind) {
    $duels = new PartyDuel;
    $p = ['duel' => [
        'kind' => $kind, 'twist' => 'silent', 'stage' => 'predict', 'pair' => [1, 2], 'players' => [1, 2, 3],
        'answers' => [], 'picks' => [], 'sequence' => [1, 3, 4, 2, 2], 'solution' => 1,
    ]];
    $duels->advance($p, [1, 2, 3], 10);
    $view = $p;
    $duels->project($view, 2, [1, 2, 3]);
    expect($view['duel'])->not->toHaveKeys(['solution', 'sequence']);
    if ($kind === 'bluff') {
        $liar = $p;
        $duels->project($liar, 1, [1, 2, 3]);
        expect($liar['duel']['solution'])->toBe(1);
    } elseif (in_array($kind, ['reflex', 'focus'], true)) {
        $duels->submit($p, 1, 'play', 0, 10.1);
    } else {
        $duels->submit($p, 1, 'play', ($p['duel']['solution'] + 1) % 4, 13);
    }
    $duels->submit($p, 2, 'play', $p['duel']['solution'], 17);
    $duels->advance($p, [1, 2, 3], 19);
    expect($p['duel']['winners'])->toBe([2]);
})->with(['math', 'reflex', 'focus', 'memory', 'odd', 'bluff']);

it('changes only the interlude rewards for surprise rules', function (string $twist, array $stars, int $oracle) {
    $duels = new PartyDuel;
    $p = ['duel' => [
        'kind' => 'math', 'twist' => $twist, 'stage' => 'predict', 'pair' => [1, 2], 'players' => [1, 2, 3, 4],
        'answers' => [], 'picks' => [],
    ], 'oracle' => [3 => 1]];
    if ($twist === 'agent') {
        $p['duel']['agent'] = 3;
    }
    if ($twist === 'crowd') {
        $p['duel']['pair'] = [1, 2, 3, 4];
    } else {
        $duels->submit($p, 3, 'predict', $twist === 'bank' ? 0 : 1, 9);
    }
    $duels->advance($p, [1, 2, 3, 4], 10);
    expect($p['deadline'])->toBe($twist === 'chaos' ? 17.0 : 19.0);
    $duels->submit($p, 1, 'play', $p['duel']['solution'], 14);
    $duels->submit($p, 2, 'play', $p['duel']['solution'], 13);
    $duels->advance($p, [1, 2, 3, 4], 19);
    expect($p['duelStars'])->toBe($stars)->and($p['oracle'][3])->toBe($oracle);
})->with([
    ['silent', [2 => 1], 1], ['chaos', [2 => 1], 1],
    ['agent', [2 => 1], 2], ['gift', [1 => 1], 1],
    ['bank', [2 => 1], 2], ['double', [2 => 1], 0],
    ['crowd', [2 => 1, 3 => 1, 4 => 1], 1], ['fusion', [1 => 1, 2 => 1], 2],
]);

it('drops an unavailable rival and hides all private data', function () {
    $p = ['step' => 0, 'mood' => 'competition', 'baseline' => [1 => 0, 2 => 0, 3 => 0]];
    $duels = new PartyDuel;
    $duels->schedule($p, $p['baseline'], [1 => 10, 2 => 10, 3 => 0]);
    $view = $p;
    $duels->project($view, 1, [1, 3]);
    expect($view)->not->toHaveKeys(['duel', 'duelKinds', 'duelTwists', 'rivals']);
    expect($duels->advance($p, [1, 3], 20))->toBeFalse()
        ->and($p)->not->toHaveKeys(['duel', 'duelStars']);
});
