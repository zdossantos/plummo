<?php

it('keeps a large scannable invitation inside the shared screen without covering the players', function (int $width, int $height) {
    $room = openRoom();
    test()->withVite();
    try {
        $page = visit('/screen/'.$room->code, ['viewport' => compact('width', 'height')])->withLocale('en-US');
        $page->assertMissing('[data-testid="screen-header-qr"]')->assertVisible('[data-testid="screen-join"] img')->assertSee('Everyone plays.')->assertPresent('[data-testid="screen-join"] img')->assertMissing('.page-controls');
        $page->page()->evaluate('() => new Promise(resolve => { const image = document.querySelector("[data-testid=screen-join] img"); if (image.complete) return resolve(); image.addEventListener("load", resolve, {once:true}); image.addEventListener("error", resolve, {once:true}); })');
        expect($page->page()->evaluate('() => { const image = document.querySelector("[data-testid=screen-join] img"); return image.complete && image.naturalWidth > 0; }'))->toBeTrue();
        expect($page->page()->evaluate('() => { const r = document.querySelector("[data-testid=screen-join]").getBoundingClientRect(); const footer = document.querySelector(".viewport-footer").getBoundingClientRect(); return r.top >= 0 && r.right <= innerWidth && r.bottom <= footer.top && r.left >= 0; }'))->toBeTrue();
        expect($page->page()->evaluate('() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth'))->toBeTrue();
        if ($width === 1920) {
            expect($page->page()->evaluate('() => document.querySelector("[data-testid=screen-join] img").getBoundingClientRect().width'))->toBeGreaterThan(500);
        }
        if ($width >= 1280) {
            expect($page->page()->evaluate('() => document.querySelector("[data-testid=screen-join] img").getBoundingClientRect().width'))->toBeGreaterThan(250);
            expect($page->page()->evaluate('() => parseFloat(getComputedStyle(document.querySelector(".screen-manual-url")).fontSize)'))->toBeGreaterThan(22);
        }
        $page->assertNoJavaScriptErrors()->screenshot(filename: 'screen-join-'.$width.'-'.$height);
    } finally {
        $room->delete();
    }
})->with([[1920, 1080], [1280, 720], [844, 390], [390, 844]]);

it('keeps the same live room when the screen switches scenery and never loads three on the phone', function () {
    $room = openRoom();
    test()->withVite();
    try {
        $screen = visit('/screen/'.$room->code, ['viewport' => ['width' => 1280, 'height' => 720]]);
        $loaded = '() => performance.getEntriesByType("resource").some(r => r.name.includes("/paperScene-"))';
        $screen->assertVisible('.paper-toggle')->assertMissing('.paper-stage');
        expect($screen->page()->evaluate($loaded))->toBeFalse();
        $screen->click('.paper-toggle')->assertVisible('.paper canvas')->assertVisible('.screen-join img');
        expect($screen->page()->evaluate($loaded))->toBeTrue();
        $phone = visit('/join/'.$room->code, ['viewport' => ['width' => 390, 'height' => 844]])->withLocale('en-US')->fill('player-name', 'Lou')->click('Continue')->click('Enter the room');
        $screen->assertSee('Lou')->click('.paper-toggle')->assertMissing('.paper-stage')->assertSee('Lou')->assertSee($room->code)->assertNoJavaScriptErrors();
        expect($phone->page()->evaluate($loaded))->toBeFalse();
    } finally {
        $room->delete();
    }
});
