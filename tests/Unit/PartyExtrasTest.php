<?php

use App\Services\PartyExtras;

it('keeps picks secret until the next game ends and scores tied leaders exactly once', function () {
    $e = new PartyExtras;
    $p = ['format' => 'apero', 'mood' => 'friends', 'program' => ['quiz', 'social', 'mini_games'], 'phase' => 'playing', 'step' => 0];
    $scores = [1 => 30, 2 => 0, 3 => 0];
    $e->start($p, $scores);
    $p['phase'] = 'break';
    $e->finish($p, [1 => 30, 2 => 40, 3 => 0]);
    expect($p['event'])->not->toBe('oracle');
    $p['step']++;
    $e->start($p, $scores);
    $e->finish($p, [1 => 31, 2 => 0, 3 => 0]);
    expect($p['event'])->toBe('oracle');
    $p['picks'] = [1 => 2, 2 => 2, 3 => 3];
    $public = $p;
    $e->project($public, null, [1, 2, 3]);
    expect($public)->not->toHaveKeys(['picks', 'ledger', 'startScores', 'spotlight'])->and($public['pick'])->toBeNull();
    $private = $p;
    $e->project($private, 1, [1, 2, 3]);
    expect($private['pick'])->toBe(2);
    $p['step']++;
    $e->start($p, $scores);
    $p['phase'] = 'awards';
    $e->finish($p, [1 => 40, 2 => 10, 3 => 0]);
    $e->finish($p, [1 => 40, 2 => 10, 3 => 0]);
    $e->project($p, null, [1, 2, 3]);
    expect($p['oracle'])->toBe([1 => 1, 2 => 1])->and($p['outcome'])->toBe([1, 2])->and($p['stars'])->toEqual([1 => 2, 2 => 2]);
});
it('limits surprise breaks and leaves classic express untouched', function () {
    $e = new PartyExtras;
    $p = ['phase' => 'break', 'step' => 0, 'program' => array_fill(0, 12, 'quiz')];
    $e->start($p, [1 => 0]);
    expect($p)->not->toHaveKey('startScores');
    $p += ['format' => 'nuit', 'mood' => 'chaos'];
    $events = [];
    for ($i = 0; $i < 11; $i++) {
        $p['step'] = $i;
        $e->start($p, [1 => 0, 2 => 0]);
        $e->finish($p, [1 => 0, 2 => 0]);
        $events[] = $p['event'];
    }
    $surprises = array_filter($events, fn ($v) => $v && $v !== 'oracle');
    expect($surprises)->toHaveCount(3)->and(array_unique($surprises))->toHaveCount(3)->and(end($events))->toBe('oracle');
});

it('recalls a repeated shared win without exposing previous pairs or removed players', function () {
    $e = new PartyExtras;
    $p = ['format' => 'grande', 'mood' => 'friends', 'program' => array_fill(0, 6, 'quiz'), 'phase' => 'break', 'step' => 0];
    foreach ([0, 1] as $i) {
        $p['step'] = $i;
        $e->start($p, [1 => 10, 2 => 20, 3 => 30]);
        $e->finish($p, [1 => 20, 2 => 30, 3 => 30]);
    }
    $p['phase'] = 'awards';
    $copy = $p;
    $e->project($copy, null, [1, 2, 3]);
    expect($copy['tandem'])->toBe([1, 2])->and($copy)->not->toHaveKey('pairs');
    $e->project($p, null, [2, 3]);
    expect($p)->not->toHaveKeys(['pairs', 'tandem']);
});

it('reserves the halfway break for the host unless a challenge takes priority', function () {
    $extras = new PartyExtras;
    foreach ([6, 12] as $length) {
        $p = ['phase' => 'break', 'format' => $length === 6 ? 'grande' : 'nuit', 'step' => intdiv($length, 2) - 1, 'program' => array_fill(0, $length, 'quiz'), 'interlude' => 'wave'];
        $before = $p;
        $before['step']--;
        $extras->project($before, null, []);
        expect($before['interlude'])->toBe('wave');
        $extras->project($p, null, []);
        expect($p)->not->toHaveKey('interlude');
    }
});
