<?php

use App\Models\Content;
use App\Models\Pack;
use App\Models\Room;
use App\Models\Tag;

it('reveals only the group tally after two private votes and one pass', function () {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    $tag = Tag::create(['name' => 'Secret vote']);
    $pack = Pack::create(['name' => 'Dinner']);
    $pack->tags()->sync([$tag->id]);
    $items = [];
    $phones = [];
    $screen = visit('/host')->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    try {
        foreach (range(1, 5) as $index) {
            $item = Content::create(['type' => 'social', 'published' => true, 'payload' => ['question' => 'Who orders dessert twice? '.$index]]);
            $items[] = $item;
            $item->tags()->sync([$tag->id]);
        }
        foreach (['Camille', 'Alex', 'Morgan'] as $name) {
            $phones[] = visit('/join/'.$room->code)->on()->mobile()->withLocale('en-US')->fill('player-name', $name)->click('Enter the room')->assertSee($name);
        }
        $phones[0]->click('[data-lobby-options]')->click('[data-choose-game]')->click('[data-game-option="social"]')->assertSee('Start game');
        foreach ($phones as $phone) {
            confirmReadyPhone($phone, $room);
        }
        $phones[0]->click('Start game');
        $screen->assertSee('Who orders dessert twice?')->assertMissing('.social-card strong');
        foreach ([$phones[0], $phones[1]] as $voter) {
            $voter->click('.social-card:has-text("Camille")')->assertSee('Vote recorded!');
        }
        $screen->assertMissing('.social-card strong');
        $phones[2]->click('.command-trigger')->click('Pass');
        $screen->assertVisible('.social-card.leader strong')->assertNoJavaScriptErrors();
        expect($screen->page()->evaluate('() => document.querySelector(".social-card.leader strong").textContent.trim()'))->toBe('2');
        $phones[0]->assertSee('+65 points');
        $phones[2]->assertDontSee('+65 points');
    } finally {
        foreach ([...$phones, $screen] as $page) {
            $page->page()->close();
        }
        $room->delete();
        foreach ($items as $item) {
            $item->delete();
        }
        $pack->delete();
        $tag->delete();
    }
});
