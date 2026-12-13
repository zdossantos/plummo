<?php

use App\Services\BonusCatalog;
use App\Services\BonusDistribution;
use App\Services\GameModes;

it('retires clock and obstruction effects from every new draw', function () {
    foreach (GameModes::types() as $mode) {
        expect(app(BonusCatalog::class)->kinds($mode))->not->toContain('watch', 'alarm', 'strike', 'freeze', 'extension', 'borrow', 'last_breath', 'leak', 'overtime', 'bolt', 'washer', 'dice', 'curtain');
    }
    expect(app(BonusCatalog::class)->kinds('quiz'))->toContain('bomb', 'poison', 'confiscate', 'magnet', 'jackpot', 'wager', 'vampire', 'karma', 'shell', 'pickpocket', 'mine', 'breaker', 'reflect', 'sabotage', 'second_life', 'comeback', 'heist', 'circuit', 'steal', 'fifty', 'revenge', 'all_in', 'insurance', 'duel', 'bounty');
});

it('bounds leader pressure and scales protection from two to eight', function () {
    $draw = app(BonusDistribution::class);
    foreach (range(2, 8) as $n) {
        $scores = array_fill(1, $n, 0);
        $neutral = $draw->weights('quiz', 1, $scores);
        expect($neutral)->not->toHaveKeys(['heist', 'comeback', 'magnet', 'bounty']);
        $scores[1] = 500;
        $first = $draw->weights('quiz', 1, $scores);
        $last = $draw->weights('quiz', 2, $scores);
        expect($first)->not->toHaveKeys(['comeback', 'heist', 'magnet']);
        expect($last['comeback'])->toBeGreaterThan(0);
        expect(abs(array_sum($last) - 1))->toBeLessThan(0.00001);
        expect(isset($last['revenge']))->toBe($n === 2);
        expect(isset($last['bounty']))->toBe($n >= 3);
    }
});

it('reduces per-player crown odds so the entire table stays below 42 percent at a moderate deficit', function () {
    $previous = 1;
    foreach (range(2, 8) as $n) {
        $scores = array_fill(1, $n, 300);
        $scores[1] = 500;
        $weights = app(BonusDistribution::class)->weights('quiz', 2, $scores);
        $p = array_sum(array_intersect_key($weights, array_flip(BonusCatalog::CROWN)));
        expect($p)->toBeLessThan($previous);
        expect(1 - (1 - $p) ** ($n - 1))->toBeLessThan(0.42);
        $previous = $p;
    }
});
