<?php

use App\Enums\ContentType;
use App\Models\Content;
use App\Models\Tag;
use App\Services\PartyProgram;
use App\Services\RoomContentCatalog;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('only schedules and reveals explicitly reviewed family content', function () {
    $room = openRoom();
    $pack = quizPack();
    $catalog = app(RoomContentCatalog::class);
    $program = app(PartyProgram::class);
    expect($catalog->availability($room, ContentType::Quiz, [$pack])['total'])->toBe(5)
        ->and($program->lineup($room, 3, 'apero', 'family')['program'])->not->toContain('quiz');
    $tag = Tag::create(['name' => 'plummo-family']);
    $items = Content::whereHas('tags.packs', fn ($query) => $query->whereKey($pack))->get();
    foreach ($items as $item) {
        $item->tags()->attach($tag);
    }
    expect($program->lineup($room, 3, 'apero', 'family')['program'])->toContain('quiz');
    $room->update(['party' => ['mood' => 'family']]);
    $items->first()->tags()->detach($tag);
    expect($catalog->availability($room, ContentType::Quiz, [$pack])['total'])->toBe(4)
        ->and($catalog->reveal($room, ContentType::Quiz, [$pack], 4, true)->modelKeys())->not->toContain($items->first()->id);
});
