<?php

use App\Services\RivalScoring;

function rivalry(string $kind, int $source = 1, int $target = 2, int $remaining = 1): array
{
    return compact('kind', 'source', 'target', 'remaining');
}

function rivalRound(array $rivals, array $awards, array $answered = [1, 2], array $scores = [1 => 80, 2 => 100]): array
{
    return [
        'scores' => $scores,
        'round' => [
            'participants' => array_keys($scores),
            'answers' => array_fill_keys($answered, ['choice' => 0]),
            'awards' => $awards,
        ],
        'bonuses' => ['rivals' => $rivals],
    ];
}

it('settles one-shot effects against original rapid awards before credit', function (string $kind, int $target, array $base, array $result) {
    $state = rivalRound([rivalry($kind, 1, $target)], $base);
    (new RivalScoring)->settle($state);

    expect($state['round']['awards'])->toEqual($result)
        ->and($state['scores'])->toBe([1 => 80, 2 => 100])
        ->and($state['bonuses']['rivals'])->toBe([]);
})->with([
    'bomb returned' => ['bomb', 2, [2 => 100], [1 => -30, 2 => 100]],
    'bomb explodes' => ['bomb', 2, [], [2 => -30]],
    'magnet rounds halves up' => ['magnet', 2, [1 => 65, 2 => 65], [1 => 85, 2 => 45]],
    'wager won' => ['wager', 2, [], [1 => 30]],
    'wager lost' => ['wager', 2, [2 => 100], [2 => 115]],
    'shell' => ['shell', 1, [1 => 100], [1 => 65]],
    'second life' => ['second_life', 1, [], [1 => 40]],
    'comeback' => ['comeback', 1, [1 => 65, 2 => 65], [1 => 98, 2 => 65]],
    'heist' => ['heist', 2, [1 => 100], [1 => 125, 2 => -25]],
    'revenge' => ['revenge', 2, [1 => 100, 2 => 30], [1 => 65, 2 => 65]],
    'all in alone' => ['all_in', 1, [1 => 100], [1 => 130]],
    'all in shared' => ['all_in', 1, [1 => 100, 2 => 30], [1 => 30, 2 => 30]],
    'insurance wrong' => ['insurance', 1, [], [1 => 25]],
    'insurance right' => ['insurance', 1, [1 => 100], [1 => 65]],
    'duel won' => ['duel', 2, [1 => 100], [1 => 120, 2 => -20]],
    'duel lost' => ['duel', 2, [2 => 100], [1 => -20, 2 => 120]],
    'duel tied' => ['duel', 2, [1 => 65, 2 => 65], [1 => 65, 2 => 65]],
    'poison or mine' => ['penalty', 2, [], [2 => -25]],
]);

it('does not reward abstention or consume a waiting rescue', function () {
    $state = rivalRound([rivalry('insurance', 1, 1), rivalry('second_life', 1, 1), rivalry('magnet')], [2 => 100], [2]);
    (new RivalScoring)->settle($state);
    expect($state['round']['awards'])->toBe([2 => 100])
        ->and($state['bonuses']['rivals'])->toBe([rivalry('second_life', 1, 1)]);
});

it('carries comeback until a success and second life until an actual mistake', function () {
    $state = rivalRound([rivalry('comeback', 1, 1), rivalry('second_life', 2, 2)], [2 => 100]);
    $scoring = new RivalScoring;
    $scoring->settle($state);
    expect($state['bonuses']['rivals'])->toHaveCount(2);

    $state['round']['awards'] = [1 => 100];
    $scoring->settle($state);
    expect($state['round']['awards'])->toBe([1 => 150, 2 => 40])
        ->and($state['bonuses']['rivals'])->toBe([]);
});

it('counts only consecutive successes from activation and consumes vampire on a miss', function () {
    $state = rivalRound([rivalry('jackpot', 1, 1, 3), rivalry('vampire', 1, 2, 3)], []);
    $state['bonuses']['streaks'] = [1 => 5];
    foreach ([115, 100, 200] as $i => $expected) {
        $state['round']['awards'] = $i === 0 ? [1 => 100, 2 => 30] : [1 => 100];
        (new RivalScoring)->settle($state);
        expect($state['round']['awards'][1])->toBe($expected);
    }
    expect($state['bonuses']['rivals'])->toBe([]);
});

it('breaks the jackpot on a miss and reads the rival streak before resetting it', function () {
    $state = rivalRound([rivalry('jackpot', 2, 2, 2), rivalry('breaker')], [1 => 100]);
    $state['bonuses']['streaks'] = [2 => 5];
    (new RivalScoring)->settle($state);
    expect($state['round']['awards'])->toBe([1 => 160])
        ->and($state['bonuses']['streaks'][1])->toBe(1)
        ->and($state['bonuses']['streaks'][2] ?? 0)->toBe(0)
        ->and($state['bonuses']['rivals'])->toBe([]);
});

it('splits a single bounty between tied winners without taking prior points', function () {
    $state = rivalRound([rivalry('bounty', 1, 0)], [1 => 83, 2 => 30, 3 => 83], [1, 2, 3], [1 => 0, 2 => 100, 3 => 0]);
    (new RivalScoring)->settle($state);
    expect($state['round']['awards'])->toEqual([1 => 98, 2 => 0, 3 => 98]);
});

it('discards departed rivals without touching their submitted base points', function () {
    $state = rivalRound([rivalry('duel'), rivalry('vampire', 1, 3, 3)], [1 => 100, 2 => 30]);
    $state['excluded'] = [2];
    (new RivalScoring)->settle($state);
    expect($state['round']['awards'])->toBe([1 => 100, 2 => 30])
        ->and($state['bonuses']['rivals'])->toBe([]);
});

it('never creates stolen points or overdraws a player under coordinated attacks', function (int $n) {
    $ids = range(1, $n);
    $scores = array_fill_keys($ids, 0);
    $scores[1] = $n === 2 ? 7 : 100;
    $effects = array_map(fn ($id) => rivalry('heist', $id, 1), range(2, $n));
    $effects[] = rivalry('duel', 2, 1);
    $base = array_fill_keys(range(2, $n), 65);
    $state = rivalRound($effects, $base, $ids, $scores);
    (new RivalScoring)->settle($state);
    $awards = $state['round']['awards'];
    expect(array_sum($awards))->toBe(array_sum($base))
        ->and($awards[1])->toBe($n === 2 ? -7 : -40);
})->with(range(2, 8));

it('reserves the voluntary all-in stake before paying attackers and reports actual deltas', function () {
    $effects = [rivalry('magnet', 2, 1), rivalry('penalty', 2, 1), rivalry('all_in', 1, 1)];
    foreach ([$effects, array_reverse($effects)] as $order) {
        $state = rivalRound($order, [1 => 100, 2 => 30], [1, 2], [1 => 0, 2 => 0]);
        (new RivalScoring)->settle($state);
        expect($state['round']['awards'][1])->toBe(0)
            ->and($state['round']['bonusDeltas'][1])->toBe(-100);
    }
});

it('limits stacked gains and resolves duplicates only once', function () {
    $state = rivalRound([rivalry('jackpot', 1, 1), rivalry('comeback', 1, 1), rivalry('penalty'), rivalry('penalty')], [1 => 100]);
    (new RivalScoring)->settle($state);
    expect($state['round']['bonusDeltas'])->toEqual([1 => 100, 2 => -25]);
});

it('skips author trials and preserves remaining durations', function () {
    $state = rivalRound([rivalry('vampire', 1, 2, 3)], [2 => 65]);
    $state['round']['author'] = 1;
    $original = $state;
    (new RivalScoring)->settle($state);
    expect($state)->toBe($original);
});

it('settles a numbered round once even when the scoring step is retried', function () {
    $state = rivalRound([rivalry('vampire', 1, 2, 3)], [1 => 100, 2 => 30]);
    $state['number'] = 1;
    $scoring = new RivalScoring;
    $scoring->settle($state);
    $settled = $state;
    $scoring->settle($state);
    expect($state)->toBe($settled);
    $state['number']++;
    $state['round']['awards'] = [1 => 100, 2 => 30];
    $scoring->settle($state);
    expect($state['bonuses']['streaks'][1])->toBe(2)
        ->and($state['bonuses']['rivals'][0]['remaining'])->toBe(1);
});
