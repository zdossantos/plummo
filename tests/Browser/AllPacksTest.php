<?php

use App\Models\Content;
use App\Models\Pack;

it('lets the chief launch from a phone without selecting a pack', function () {
    $pack = Pack::findOrFail(quizPack());
    $tag = $pack->tags()->sole();
    $ids = $tag->contents()->pluck('contents.id');
    $room = openRoom();
    test()->withVite();
    try {
        $chief = visit('/join/'.$room->code)->on()->mobile()->withLocale('fr-FR')->fill('player-name', 'Camille')->click('Rejoindre le salon');
        $chief->click('[data-lobby-options]')->assertSee('Tous les packs')->click('[data-settings]')->click('[data-choose-packs]')->assertSee('Sans sélection, tous les packs sont utilisés.');
        $chief->click('[data-slot="drawer-content"] button:has-text("Fermer")')->fill('game-rounds', '5')->click('[data-apply]');
        $chief->assertMissing('[data-ready]');
        $chief->assertEnabled('button:has-text("Lancer la partie")')->click('button:has-text("Lancer la partie")')->assertSee('Quiz · 1 / 5')->assertNoJavaScriptErrors();
        expect($room->fresh()->game_setup['packs'])->toBe([]);
    } finally {
        $room->delete();
        Content::whereIn('id', $ids)->delete();
        $pack->delete();
        $tag->delete();
    }
});
