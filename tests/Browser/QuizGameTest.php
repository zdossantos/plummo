<?php

use App\Models\Content;
use App\Models\Pack;
use App\Models\Room;

it('plays a quiz with a shared screen and two separate phones then returns to the persistent lobby', function () {
    // Pest serves several browser contexts through one application instance.
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    $pack = Pack::findOrFail(quizPack());
    $tag = $pack->tags()->sole();
    $ids = $tag->contents()->pluck('contents.id');
    $screen = visit('/')->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    try {
        $first = visit('/join/'.$room->code)->on()->mobile()->withLocale('en-US')
            ->fill('player-name', 'Camille')->click('Continue')->click('Enter the room')->assertSee('Prepare a quiz');
        $second = visit('/join/'.$room->code)->on()->mobile()->withLocale('en-US')
            ->fill('player-name', 'Alex')->click('Continue')->click('Enter the room')->assertSee('Alex');
        $first->click('button[aria-label="Controls"]')->click('Score target')->assertSee('No point limit')->click('label:has-text("No point limit")')->fill('session-target', '50')->click('Save target')->assertSee('Target: 50 points');
        $first->click('button[aria-label="Play"]')->click('[data-settings]')->click('[data-choose-packs]')->click('input[type="checkbox"][value="'.$pack->id.'"]')->click('[data-slot="drawer-content"] button:has-text("Close")');
        $first->assertSee('5 unseen questions');
        expect($first->page()->locator('#game-rounds')->inputValue())->toBe('5');
        $first->click('[data-apply]');
        confirmReadyPhone($first, $room);
        confirmReadyPhone($second, $room);
        $first->page()->locator('button:has-text("Start quiz")')->click(['noWaitAfter' => true]);
        $first->assertSee('Quiz · Question 1 / 5');
        $second->assertSee('Quiz · Question 1 / 5');
        $screen->assertSee('Quiz · Question 1 / 5')->assertVisible('[data-testid="screen-header-qr"]')->assertNoJavaScriptErrors();
        $first->page()->locator('button[aria-label="Pause game"]')->click(['noWaitAfter' => true]);
        $screen->assertSee('Game paused')->assertVisible('[data-testid="screen-header-qr"]');
        $first->page()->locator('button:has-text("Resume")')->click(['noWaitAfter' => true]);
        $first->assertEnabled('.game-choice[data-answer="0"] > button:first-child');
        $first->page()->locator('.game-choice[data-answer="0"] > button:first-child')->click(['noWaitAfter' => true]);
        $first->assertSee('Answer saved.');
        $second->page()->locator('.game-choice[data-answer="1"] > button:first-child')->click(['noWaitAfter' => true]);
        $second->assertSee('0 points for this question');
        $first->assertSee('100 points for this question');
        $first->assertVisible('[data-testid="phone-points-gain"]')->assertSee('+100 points');
        $second->assertMissing('[data-testid="phone-points-gain"]');
        $screen->assertSee('Mini-game leaderboard')->assertSee('Well done, Camille!')->assertSee('Session target reached')->assertVisible('[data-testid="screen-header-qr"]');
        $first->assertSee('Mini-game leaderboard')->assertPresent('.podium')->assertMissing('.page-deck');
        $first->refresh()->assertSee('Mini-game leaderboard')->assertMissing('[data-testid="phone-points-gain"]');
        $first->page()->locator('button:has-text("Back to lobby")')->click(['noWaitAfter' => true]);
        $first->click('button[aria-label="Controls"]')->click('Score target')->assertSee('Score target')->assertDontSee('Prepare a quiz');
        $screen->assertVisible('[data-testid="screen-preparation"]')->assertSee('Camille')->assertSee('100 Points');
        $identity = $room->players()->where('name', 'Camille')->sole()->id;
        $first->refresh()->assertSee('Camille')->assertSee('100 Points')->assertDontSee('Prepare a quiz');
        expect($room->players()->where('name', 'Camille')->sole()->id)->toBe($identity);
        $first->click('button[aria-label="Controls"]')->click('Score target')->click('[data-session-extend]')->fill('session-extra', '500')->click('[data-slot="drawer-content"] button[type="submit"]')->assertSee('Target: 600 points')->click('button[aria-label="Play"]')->assertSee('Prepare a quiz');
        $screen->assertSee('Target: 600 points')->assertSee('100 Points');
        $second->refresh()->assertSee('Alex')->assertSee('0 Points');
        expect($room->fresh()->point_target)->toBe(600);
        $first->assertNoJavaScriptErrors();
        $second->assertNoJavaScriptErrors();
        expect($room->players()->count())->toBe(2);
        $screen->screenshot(filename: 'quiz-screen-results-lobby');
    } finally {
        $room->delete();
        Content::whereIn('id', $ids)->delete();
        $pack->delete();
        $tag->delete();
    }
});
