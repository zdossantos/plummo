<?php

use App\Models\Room;

it('lets the host moderate the room from a compact phone', function () {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    visit('/host')->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    try {
        $url = '/join/'.$room->code;
        $host = visit($url, ['viewport' => ['width' => 320, 'height' => 568]])->withLocale('en-US')
            ->fill('player-name', 'Camille')->click('Continue')->click('Enter the room')->assertSee('Prepare a quiz');
        $guest = visit($url)->on()->mobile()->withLocale('en-US')
            ->fill('player-name', 'Alex')->click('Continue')->click('Enter the room')->assertSee('Alex');
        $guest->click('.message-shortcut')->assertVisible('#chat-message');

        $host->click('.command-trigger');
        $host->page()->locator('.command-drawer')->getByRole('button', ['name' => 'Room', 'exact' => true])->click(['timeout' => 10000]);
        $host->assertSee('Room and chat')
            ->click('Close the room to new players')->assertSee('Reopen the room to new players')
            ->click('Turn off chat')->assertSee('Turn on chat');
        $guest->page()->locator('#chat-message')->waitFor(['state' => 'detached', 'timeout' => 10000]);
        $guest->assertMissing('.message-shortcut');

        $id = $room->players()->where('name', 'Alex')->sole()->id;
        $host->page()->locator('#remove-player')->selectOption((string) $id, ['timeout' => 10000]);
        $host->page()->evaluate('() => { window.confirm = message => { window.removeMessage = message; return true; }; }');
        $host->click('button:has-text("Remove player")');
        expect($host->page()->evaluate('() => window.removeMessage'))->toBe('Remove Alex from the room?');
        $guest->assertSee('The host removed you from the room.');
        expect($room->players()->findOrFail($id)->removed_at)->not->toBeNull();

        $host->click('Turn on chat')->assertSee('Turn off chat')->assertVisible('.message-shortcut');
        $host->click('Reopen the room to new players')->assertSee('Close the room to new players');
        $host->assertNoJavaScriptErrors();
    } finally {
        $room->delete();
    }
});
