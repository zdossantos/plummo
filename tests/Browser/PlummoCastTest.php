<?php

use App\Models\Room;
use Pest\Browser\Support\Screenshot;

it('directs a public reaction from the mobile Plummo to a second player on TV', function () {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    $screen = visit('/', ['viewport' => ['width' => 1366, 'height' => 768]])->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    try {
        $phone = visit('/join/'.$room->code, ['viewport' => ['width' => 390, 'height' => 844]])->withLocale('en-US')->fill('player-name', 'Camille')->click('Enter the room')->assertVisible('[data-lobby-options]');
        $other = visit('/join/'.$room->code)->on()->mobile()->withLocale('en-US')->fill('player-name', 'Alex')->click('Enter the room');
        $screen->assertSee('Alex');
        $phone->assertVisible('.phone-game-plummo[role="button"]')->click('.phone-game-plummo')->assertVisible('.cast-wheel');
        $phone->assertPresent('select option:has-text("Alex")');
        $phone->page()->evaluate('() => { const el = document.querySelector("[role=dialog] select"); el.selectedIndex=1; el.dispatchEvent(new Event("change",{bubbles:true})) }');
        copy(Screenshot::path($phone->page()->screenshot(true, 'cast-phone')), '/tmp/cast-phone.png');
        $phone->click('.cast-wheel button[aria-label="Send a heart"]');
        $screen->assertSee('❤️ → Alex')->assertPresent('[data-act="love"]')->assertPresent('[data-act="receive"]');
        copy(Screenshot::path($screen->page()->screenshot(true, 'cast-screen')), '/tmp/cast-screen.png');
        $phone->assertNoJavaScriptErrors();
        $screen->assertNoJavaScriptErrors();
    } finally {
        foreach (array_filter([$phone ?? null, $other ?? null, $screen]) as $browser) {
            $browser->page()->close();
        }
        $room->delete();
    }
});
