<?php

use App\Services\PartyInterlude;

it('keeps surprises consistent across devices and the mime secret on one phone', function () {
    $show = new PartyInterlude;
    $rare = 0;
    for ($i = 0; $i < 100; $i++) {
        $tv = $show->cue((string) $i, 0, [8, 2, 4], null);
        expect($tv)->toBe($show->cue((string) $i, 0, [2, 4, 8], null));
        $phones = array_map(fn ($id) => $show->cue((string) $i, 0, [8, 2, 4], $id), [8, 2, 4]);
        if ($tv === 'mime') {
            $rare++;
            expect(count(array_filter($phones, fn ($v) => $v !== 'mime')))->toBe(1);
            expect($show->cue((string) $i, 0, [8, 2, 4], 99))->toBe('mime');
        } else {
            expect(array_unique($phones))->toBe([$tv]);
        }
        expect($show->cue((string) $i, 1, [8, 2, 4], null))->not->toBe($tv);
    }
    expect($rare)->toBeGreaterThan(0)->toBeLessThan(25);
});
