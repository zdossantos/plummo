<?php

use App\Services\PartyPace;

it('rotates categories, avoids recent games and respects availability', function () {
    expect(PartyPace::pool(['drawing', 'quiz', 'mini_games'], ['blind_test', 'quiz'], false))->toBe(['drawing'])
        ->and(PartyPace::pool(['drawing', 'quiz', 'mini_games'], ['phrase', 'drawing'], false))->toBe(['mini_games'])
        ->and(PartyPace::pool(['quiz', 'mini_games'], ['drawing'], true))->toBe(['mini_games'])
        ->and(PartyPace::pool(['quiz'], ['quiz'], false))->toBe(['quiz']);
});
