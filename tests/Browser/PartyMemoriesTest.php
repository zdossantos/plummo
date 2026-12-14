<?php

use App\Models\Room;

it('previews eight avatars locally and remembers a reduced-motion personality after reload', function () {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    $screen = visit('/', ['reducedMotion' => 'reduce', 'viewport' => ['width' => 1366, 'height' => 768]])->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    try {
        $phone = visit('/join/'.$room->code, ['viewport' => ['width' => 390, 'height' => 844]])->withLocale('en-US')->fill('player-name', 'Camille')->click('Enter the room')->assertVisible('[data-lobby-options]');
        foreach (range(1, 7) as $number) {
            $room->players()->create(['name' => 'Guest'.$number, 'accessories' => ['cap'], 'color' => 'violet', 'identity_hash' => hash('sha256', random_bytes(16)), 'last_seen_at' => now(), 'connected_since' => now()]);
        }
        $screen->assertSee('Guest7');
        $phone->refresh()->click('.command-trigger')->assertVisible('.memory-control')->click('.memory-control')->assertSee('My Plummo’s personality');
        $photo = 'svg[aria-label="Our Plummo night"]';
        $phone->assertVisible($photo);
        expect($phone->page()->evaluate("() => document.querySelectorAll('$photo svg').length"))->toBe(8)
            ->and($phone->page()->evaluate("() => document.querySelector('$photo').outerHTML.includes('Camille')"))->toBeFalse();
        $phone->assertPresent('.memory-drawer [data-trait="joker"][data-expression="smirk"]');
        $phone->click('Shy')->assertPresent('.memory-drawer button[aria-pressed="true"]:has-text("Shy")');
        $screen->assertPresent('[data-personality="shy"][data-pose="hello"][data-expression="blush"]');
        expect($screen->page()->evaluate('() => getComputedStyle(document.querySelector("[data-personality]")).transitionDuration'))->toBe('0s');
        $phone->click('.memory-drawer input[type="checkbox"]')->assertSee('Guest7');
        expect($phone->page()->evaluate("() => document.querySelector('$photo').textContent.includes('Camille')"))->toBeTrue();
        $phone->page()->evaluate('() => { HTMLAnchorElement.prototype.click = function () { if (this.download === "Plummo.png" && this.href.startsWith("data:image/png;base64,")) document.body.dataset.localPhoto="saved"; }; }');
        $phone->click('Save group photo')->assertPresent('body[data-local-photo="saved"]')->assertNoJavaScriptErrors();
        $phone->refresh()->click('.command-trigger')->click('.memory-control')->assertPresent('.memory-drawer button[aria-pressed="true"]:has-text("Shy")')->assertNoJavaScriptErrors();
        $screen->assertNoJavaScriptErrors();
    } finally {
        foreach (array_filter([$phone ?? null, $screen]) as $page) {
            $page->page()->close();
        }
        $room->delete();
    }
});
