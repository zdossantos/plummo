<?php

use App\Services\ConnectionGame;

it('compares short answers using accents, articles, plurals and a bounded synonym list', function () {
    $game = new ConnectionGame;
    $texts = [9 => 'Les vélos', 12 => 'Bicyclette !', 26 => 'Vélo', 35 => 'Bus', 58 => ''];
    expect($game->awards('telepathy', $texts, array_keys($texts), []))->toBe([9 => 33, 12 => 33, 26 => 33])
        ->and($game->awards('original', $texts, array_keys($texts), []))->toBe([35 => 65])
        ->and($game->awards('duo', $texts, array_keys($texts), [[9, 12, 26], [35, 58]]))->toBe([9 => 65, 12 => 65, 26 => 65])
        ->and($game->awards('unanimous', $texts, array_keys($texts), []))->toBe([])
        ->and($game->awards('unanimous', [1 => 'bikes', 2 => 'bicycle'], [1, 2], []))->toBe([1 => 65, 2 => 65])
        ->and($game->awards('unanimous', [1 => 'a cat', 2 => 'cats'], [1, 2, 3], []))->toBe([]);
});

it('pairs everyone once without solo players and rotates partnerships', function () {
    $game = new ConnectionGame;
    foreach (range(2, 8) as $count) {
        $ids = range(40, 39 + $count);
        $teams = $game->teams($ids, []);
        expect(array_merge(...$teams))->toEqualCanonicalizing($ids);
        foreach ($teams as $team) {
            expect(count($team))->toBeIn([2, 3]);
        }
        if ($count === 4) {
            $next = $game->teams($ids, $teams);
            expect(array_intersect($teams[0], $next[0]))->toHaveCount(1);
        }
    }
});

it('rotates every variant and uses each bilingual prompt once across the full catalogue', function () {
    $game = new ConnectionGame;
    $state = [];
    $variants = $questions = [];
    $fr = require dirname(__DIR__, 2).'/lang/fr/connection.php';
    $en = require dirname(__DIR__, 2).'/lang/en/connection.php';
    foreach (range(1, 100) as $round) {
        $payload = $game->prepare($state, 'mixed', [1, 2, 3, 4]);
        expect($payload['variant'])->not->toBe($state['round']['payload']['variant'] ?? null)
            ->and($fr[$payload['question']])->not->toBeEmpty()
            ->and($en[$payload['question']])->not->toBeEmpty();
        $state['round']['payload'] = $payload;
        $questions[] = $payload['question'];
        $variants[] = $payload['variant'];
        if ($round % 4 === 0) {
            expect($variants)->toEqualCanonicalizing(ConnectionGame::VARIANTS);
            $variants = [];
        }
    }
    expect(array_unique($questions))->toHaveCount(100);
});

it('ignores passes and only awards the two matching members of a trio', function () {
    $game = new ConnectionGame;
    $answers = [2 => 'Un chat', 3 => 'Chien', 4 => 'chats', 5 => '', 6 => 'chat'];
    expect($game->awards('duo', $answers, array_keys($answers), [[2, 3, 4], [5, 6]]))->toBe([2 => 65, 4 => 65])
        ->and($game->awards('original', [1 => 'chat', 2 => ''], [1, 2], []))->toBe([]);
});
