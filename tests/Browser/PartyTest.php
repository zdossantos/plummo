<?php

use App\Models\Room;

it('requires the second phone to confirm the cooperative programme and shows team progress on the TV', function () {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    test()->withVite();
    $screen = visit('/host', ['viewport' => ['width' => 1280, 'height' => 720]])->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();

    try {
        $chief = visit('/join/'.$room->code, ['viewport' => ['width' => 390, 'height' => 844]])->withLocale('en-US')
            ->fill('player-name', 'Camille')->click('Continue')->click('Enter the room')->assertSee('Prepare a quiz');
        $guest = visit('/join/'.$room->code, ['viewport' => ['width' => 320, 'height' => 568]])->withLocale('en-US')
            ->fill('player-name', 'Alex')->click('Continue')->click('Enter the room')->assertSee('Alex');
        $chief->click('[data-testid="other-modes"]')->click('[data-testid="party-open"]')->click('Team vs Plummo')
            ->assertEnabled('[data-testid="party-prepare"]')->click('[data-testid="party-prepare"]')
            ->assertSee('1 / 2 ready')->assertDisabled('[data-testid="party-start"]');
        $screen->assertSee('Team vs Plummo')->assertSee('Shared goal · 60% correct')->assertMissing('[data-testid="party-start"]');
        $guest->assertSee('Team vs Plummo')->assertMissing('[data-testid="party-start"]')->click('[data-testid="party-ready"]');
        $chief->assertSee('2 / 2 ready')->assertEnabled('[data-testid="party-start"]')->click('[data-testid="party-start"]');
        $screen->assertSee('Team · 0/0 correct')->assertVisible('.team-meter')->assertMissing('.mission-trigger')->assertNoJavaScriptErrors();
        $chief->assertVisible('.mission-trigger')->assertNoJavaScriptErrors();
        $guest->assertVisible('.mission-trigger')->assertNoJavaScriptErrors();
        expect($room->fresh()->party)->toMatchArray(['mode' => 'coop', 'phase' => 'playing']);
    } finally {
        foreach (array_filter([$guest ?? null, $chief ?? null, $screen]) as $page) {
            $page->page()->close();
        }
        $room->delete();
    }
});
