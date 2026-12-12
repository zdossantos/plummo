<?php

use App\Models\Content;
use App\Models\Pack;
use App\Models\Room;
use App\Services\DrawingGame;
use App\Services\GameEngine;

it('keeps a full bonus pocket clear of a usable drawing canvas at every controller size', function (int $width, int $height) {
    app()->terminating(function () {
        app('cookie')->flushQueuedCookies();
        app('session.store')->flush();
    });
    test()->withVite();
    visit('/host')->withLocale('en-US')->assertSee('Everyone plays.');
    $room = Room::latest('id')->firstOrFail();
    $pack = Pack::findOrFail(drawingPack());
    $tag = $pack->tags()->sole();
    $ids = $tag->contents()->pluck('contents.id');
    try {
        // Join at a comfortable size; then test the actual game at each usable viewport.
        $phone = visit('/join/'.$room->code)->withLocale('en-US')->fill('player-name', 'Camille')->click('Continue')->click('Enter the room')->assertSee('Prepare a quiz');
        visit('/join/'.$room->code)->withLocale('en-US')->fill('player-name', 'Alex')->click('Continue')->click('Enter the room')->assertSee('Alex');
        $engine = app(GameEngine::class);
        prepareReadyGame($room, ['type' => 'drawing', 'packs' => [$pack->id], 'rounds' => 1, 'duration' => 150, 'bonuses' => true]);
        $game = $engine->start($room, ['type' => 'drawing', 'packs' => [$pack->id], 'rounds' => 1, 'duration' => 150, 'bonuses' => true]);
        $player = $room->players()->where('name', 'Camille')->sole();
        app(DrawingGame::class)->choose($room, $player, 0, $game->id, 1);
        $game->refresh();
        $state = $game->state;
        $state['bonuses']['inventory'][$player->id] = [['id' => 'one', 'kind' => 'shield'], ['id' => 'two', 'kind' => 'bolt']];
        $state['bonuses']['pending'][$player->id] = ['id' => 'three', 'kind' => 'soap'];
        $game->update(['state' => $state]);
        $phone->page()->setViewportSize($width, $height);
        $phone->refresh()->assertVisible('[data-testid="drawing-board"]')->assertVisible('.bonus-pending');
        $phone->page()->evaluate('() => document.fonts.ready');
        // ResizeObserver sizes the SVG on the next animation frame after visibility.
        // Await readiness and measure in one evaluation; Page::waitForFunction does
        // not consume its lazy protocol generator in the installed Pest version.
        $geometry = $phone->page()->evaluate(<<<'JS'
        async () => {
            const minimum = innerHeight < 420 ? 100 : 170;
            const deadline = performance.now() + 5000;
            while (document.querySelector('[data-testid="drawing-board"]').getBoundingClientRect().height < minimum) {
                if (performance.now() >= deadline) throw new Error('Drawing canvas did not reach its usable height');
                await new Promise(requestAnimationFrame);
            }
            const canvas = document.querySelector('[data-testid="drawing-board"]').getBoundingClientRect();
            const pocket = document.querySelector('.bonus-pocket').getBoundingClientRect();
            const rules = document.querySelector('[data-game-rules]');
            const rulesBox = rules.getBoundingClientRect();
            const rulesHit = document.elementFromPoint(rulesBox.x + rulesBox.width / 2, rulesBox.y + rulesBox.height / 2);
            const objects = [...document.querySelectorAll('.bonus-object, .bonus-pending, [data-drawing-settings], .game-pause')].map(e => e.getBoundingClientRect());
            return {
                canvasHeight: canvas.height,
                canvasWidth: canvas.width,
                below: pocket.top >= canvas.bottom,
                clear: pocket.bottom <= canvas.top || pocket.top >= canvas.bottom || pocket.right <= canvas.left || pocket.left >= canvas.right,
                touchable: [...document.querySelectorAll('.bonus-object, .bonus-pending')].every(e => {
                    const r = e.getBoundingClientRect();
                    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                    return r.width >= 44 && r.height >= 44 && !!hit && e.contains(hit);
                }),
                pendingFirst: document.querySelector('.bonus-pocket').firstElementChild.matches('.bonus-pending'),
                rulesReachable: rulesBox.width >= 44 && rulesBox.height >= 44 && rules.contains(rulesHit),
                rulesClearOfPocket: rulesBox.right <= pocket.left || rulesBox.bottom <= pocket.top || rulesBox.top >= pocket.bottom,
                reachable: objects.every(r => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth),
                overflow: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth
            };
        }
        JS);
        expect($geometry['canvasHeight'])->toBeGreaterThanOrEqual($height < 420 ? 100 : 170);
        expect(abs($geometry['canvasWidth'] - $geometry['canvasHeight']))->toBeLessThan(2);
        expect($geometry['clear'])->toBeTrue();
        if ($width < 600 && $height > 450) {
            expect($geometry['below'])->toBeTrue();
            expect($geometry['rulesClearOfPocket'])->toBeTrue();
        }
        expect($geometry['touchable'])->toBeTrue();
        expect($geometry['rulesReachable'])->toBeTrue();
        expect($geometry['pendingFirst'])->toBeTrue();
        expect($phone->page()->evaluate('() => { const canvas=document.querySelector("[data-testid=drawing-board]").getBoundingClientRect(); return [...document.querySelectorAll(".drawing-toolbar > button")].every(e => { const r=e.getBoundingClientRect(); const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return r.width >= 40 && r.height >= 40 && !!top?.closest("button") && (r.bottom <= canvas.top || r.top >= canvas.bottom || r.right <= canvas.left || r.left >= canvas.right); }); }'))->toBeTrue();
        expect($geometry['reachable'])->toBeTrue();
        expect($geometry['overflow'])->toBeFalse();
        $phone->click('[data-drawing-settings]')->assertVisible('.drawing-settings-drawer');
        $phone->click('[data-drawing-color="#ffffff"]')->assertAttribute('[data-drawing-color="#ffffff"]', 'aria-pressed', 'true');
        $phone->assertNoJavaScriptErrors()->screenshot(filename: 'controller-drawing-'.$width.'-'.$height);
    } finally {
        $room->delete();
        Content::whereIn('id', $ids)->delete();
        $pack->delete();
        $tag->delete();
    }
})->with([[320, 568], [360, 640], [375, 667], [390, 664], [430, 740], [667, 375], [844, 390], [768, 1024]]);
