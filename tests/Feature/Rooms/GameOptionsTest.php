<?php

use App\Models\Content;
use App\Models\Pack;
use App\Models\Tag;
use Illuminate\Foundation\Testing\DatabaseTransactions;

uses(DatabaseTransactions::class);

it('offers only packs matching the game and games matching connected player count', function () {
    $this->withCredentials();
    $room = openRoom();
    [, $token] = enterRoom($room);
    $quiz = quizPack();
    $drawing = drawingPack();
    phrasePack();
    $this->withCookie('plummo_player_'.$room->code, $token)->postJson('/rooms/'.$room->code.'/game-options', ['type' => 'quiz'])->assertOk()->assertJsonCount(1, 'packs')->assertJsonPath('packs.0.id', $quiz)->assertJsonPath('games', ['quiz', 'blind_test', 'mini_games']);
    enterRoom($room, 'Alex');
    $this->withCookie('plummo_player_'.$room->code, $token)->postJson('/rooms/'.$room->code.'/game-options', ['type' => 'drawing'])->assertOk()->assertJsonCount(1, 'packs')->assertJsonPath('packs.0.id', $drawing)->assertJsonPath('games', ['quiz', 'blind_test', 'drawing', 'mini_games', 'connection']);
});

it('keeps the options query count constant and requires all pack tags on one published item', function () {
    $this->withCredentials();
    $room = openRoom();
    [, $token] = enterRoom($room);
    $this->withCookie('plummo_player_'.$room->code, $token);
    $quiz = quizPack();
    $url = '/rooms/'.$room->code.'/game-options';
    $measure = function () use ($url) {
        DB::enableQueryLog();
        DB::flushQueryLog();
        $response = $this->postJson($url, ['type' => 'quiz'])->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return [$count, $response];
    };
    [$baseline] = $measure();
    $tags = [Tag::firstOrFail()->id, Tag::create(['name' => 'Science'])->id];
    $items = Content::orderBy('id')->get();
    $items[0]->tags()->sync([$tags[1]]);
    $items[1]->tags()->sync($tags);
    $items[1]->update(['published' => false]);
    Pack::create(['name' => 'Empty']);
    foreach (range(1, 12) as $index) {
        Pack::create(['name' => "Extra $index"])->tags()->sync($tags);
    }
    [$expanded, $response] = $measure();
    $response->assertJsonCount(1, 'packs')->assertJsonPath('packs.0.id', $quiz)->assertJsonPath('availability.total', 3);
    $items[1]->update(['published' => true]);
    $this->postJson($url, ['type' => 'quiz'])->assertOk()->assertJsonCount(13, 'packs')->assertJsonPath('availability.total', 4);
    expect($expanded)->toBe($baseline);
});
