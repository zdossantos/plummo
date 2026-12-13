<?php

use App\Enums\ContentType;
use App\Models\Content;
use App\Models\Game;
use App\Models\Pack;
use App\Models\Tag;
use App\Models\User;
use App\Services\BonusCatalog;
use App\Services\ContentImportPreview;
use App\Services\GameEngine;
use App\Services\RoomService;
use App\Services\SocialGame;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;

uses(DatabaseTransactions::class);

function socialRoom(string $type = 'social', int $size = 3): array
{
    test()->withCredentials();
    $room = openRoom();
    $ids = $tokens = [];
    foreach (range(1, $size) as $i) {
        [$ids[], $tokens[]] = enterRoom($room, 'Alex');
    }
    $tag = Tag::create(['name' => $type]);
    $pack = Pack::create(['name' => $type]);
    $pack->tags()->sync([$tag->id]);
    foreach (range(1, 5) as $i) {
        $payload = match ($type) {
            'affinity' => ['question' => 'Destination '.$i, 'choices' => ['Rome', 'Paris', 'Lille', 'Nice']],
            'impostor' => ['word' => 'Plage '.$i, 'other' => 'Piscine '.$i],
            default => ['question' => 'Qui partirait en bus ? '.$i],
        };
        Content::create(['type' => $type, 'published' => true, 'payload' => $payload])->tags()->sync([$tag->id]);
    }
    $settings = ['type' => $type, 'duration' => 15, 'rounds' => $type === 'affinity' ? 1 : 5, 'packs' => [], 'bonuses' => true];
    $game = test()->withCookie('plummo_player_'.$room->code, $tokens[0])->startReadyGame($room, $settings)->assertCreated()->json('game');
    $vote = fn (int $index, int $choice) => test()->withCookie('plummo_player_'.$room->code, $tokens[$index])->postJson('/rooms/'.$room->code.'/answer', ['game_id' => $game['id'], 'round' => 1, 'choice' => $choice]);

    return [$room, $ids, $game, $vote];
}

it('keeps social votes secret, distinguishes namesakes and credits correct predictions once', function () {
    [$room, $ids, $game, $vote] = socialRoom();
    expect($game['round']['candidates'])->toBe($ids)->and($game['bonuses']['enabled'])->toBeFalse();
    $vote(0, 3)->assertUnprocessable();
    $vote(0, 0)->assertOk()->assertJsonPath('game.round.totals', []);
    $vote(0, 1)->assertConflict();
    $vote(1, 0)->assertOk();
    $public = app(GameEngine::class)->advanceAndView($room, null, true);
    expect($public['round'])->not->toHaveKeys(['votes', 'answers'])->and($public['round']['totals'])->toBe([]);
    $vote(2, 8)->assertJsonPath('game.phase', 'reveal')->assertJsonPath('game.round.winners', [$ids[0]])->assertJsonPath('game.round.totals.'.$ids[0], 2);
    $vote(2, 1)->assertConflict();
    app(GameEngine::class)->tick($room);
    expect((int) $room->players()->sum('score'))->toBe(130);
});

it('treats a full tie and insufficient votes as neutral and honors partial ties', function () {
    $game = app(SocialGame::class);
    expect($game->leaders([5 => 1, 7 => 1, 8 => 1]))->toBe([])
        ->and($game->leaders([5 => 1, 7 => 0, 8 => 0]))->toBe([])
        ->and($game->leaders([5 => 1, 7 => 1, 8 => 0]))->toBe([5, 7]);
});

it('keeps the original ballot positions and cancels votes for a withdrawn player', function () {
    [$room, $ids, $game, $vote] = socialRoom('social', 4);
    $vote(0, 1)->assertOk();
    app(GameEngine::class)->withdraw($room, $room->players()->findOrFail($ids[1]));
    $vote(2, 1)->assertUnprocessable();
    $vote(2, 3)->assertOk();
    $vote(3, 3)->assertJsonPath('game.round.winners', [$ids[3]]);
    expect((int) $room->players()->sum('score'))->toBe(130);
});

it('recognizes legacy vote objects in voting only', function (string $type) {
    $catalog = app(BonusCatalog::class);
    expect($catalog->phase($type))->toBe('voting')
        ->and($catalog->legacyKinds($type))->toContain('shield', 'dice', 'curtain', 'bolt', 'boomerang')
        ->not->toContain('stamp', 'singer', 'advert');
})->with(['social', 'affinity', 'impostor']);

it('waits after losing quorum and never scores canceled ballots', function () {
    [$room, $ids, $game, $vote] = socialRoom();
    $vote(0, 0)->assertOk();
    $vote(1, 0)->assertOk();
    $player = $room->players()->findOrFail($ids[2]);
    $player->update(['left_at' => now()]);
    app(GameEngine::class)->withdraw($room, $player);
    expect(app(GameEngine::class)->advanceAndView($room, null)['phase'])->toBe('waiting');
    expect((int) $room->players()->sum('score'))->toBe(0);
});

it('keeps preferences private until the last prediction and rotates the subject', function () {
    [$room, $ids, $game, $vote] = socialRoom('affinity');
    $subject = array_search($game['round']['subject'], $ids, true);
    [$first, $second] = array_values(array_diff([0, 1, 2], [$subject]));
    $vote($first, 1)->assertForbidden();
    $vote($subject, 2)->assertOk()->assertJsonPath('game.phase', 'voting');
    $vote($first, 2)->assertOk();
    expect(app(GameEngine::class)->advanceAndView($room, null, true)['round']['solution'])->toBeNull();
    $vote($second, 3)->assertJsonPath('game.round.solution', 2);
    expect((int) $room->players()->sum('score'))->toBe(65);
    $this->travel(7)->seconds();
    expect(app(GameEngine::class)->advanceAndView($room, null)['round']['subject'])->not->toBe($ids[$subject]);
});

it('never sends impostor words to TV before results and gives one different word', function () {
    [$room, $ids, $game, $vote] = socialRoom('impostor', 4);
    $engine = app(GameEngine::class);
    $tv = $engine->advanceAndView($room, null, true);
    expect(json_encode($tv))->not->toContain('Plage', 'Piscine');
    $words = array_map(fn ($id) => $engine->advanceAndView($room, $room->players()->findOrFail($id))['me']['word'], $ids);
    expect(count(array_unique($words)))->toBe(2);
    $game = Game::findOrFail($game['id']);
    $state = $game->state;
    $state['deadline'] = $engine->time();
    $game->update(['state' => $state]);
    $intruder = array_search($state['round']['impostor'], $ids, true);
    foreach ($ids as $i => $id) {
        $vote($i, $i === $intruder ? 8 : $intruder)->assertOk();
    }
    expect($engine->advanceAndView($room, null, true)['round']['impostor'])->toBe($ids[$intruder]);
    expect((int) $room->players()->sum('score'))->toBe(195);
});

it('accepts both languages of all six sample catalogues without publishing', function () {
    foreach (['fr', 'en'] as $locale) {
        Tag::create(['name' => 'Plummo '.strtoupper($locale)]);
        foreach (['social' => 15, 'affinity' => 8, 'impostor' => 8] as $type => $count) {
            $name = $type.'-'.$locale.'.csv';
            $sample = new UploadedFile(base_path('docs/soiree/'.$name), $name, 'text/csv', null, true);
            $preview = app(ContentImportPreview::class)->read(ContentType::from($type), $sample, []);
            expect($preview['rows'])->toHaveCount($count);
            foreach ($preview['rows'] as $row) {
                expect($row['errors'])->toBe([])->and($row['tag_ids'])->toHaveCount(1);
            }
        }
    }
});

it('hides individual vote gains from public scores until the game ends', function () {
    [$room, $ids, $game, $vote] = socialRoom();
    $vote(0, 0)->assertOk();
    $vote(1, 0)->assertOk();
    $vote(2, 8)->assertJsonPath('game.phase', 'reveal');
    $tv = app(RoomService::class)->state($room, null, true);
    expect(array_sum($tv['game']['scores']))->toBe(0)
        ->and(array_sum(array_column($tv['room']['ranking'], 'score')))->toBe(0)
        ->and(array_sum(array_column($tv['room']['players'], 'score')))->toBe(0)
        ->and($tv['game']['round']['awards'])->toBe([]);
    $this->travel(7)->seconds();
    expect(array_sum(app(RoomService::class)->state($room, null, true)['game']['scores']))->toBe(0);
});

it('cancels the round when the impostor leaves despite quorum', function () {
    [$room,$ids,$game] = socialRoom('impostor', 5);
    $spy = Game::findOrFail($game['id'])->state['round']['impostor'];
    $engine = app(GameEngine::class);
    $engine->withdraw($room, $room->players()->findOrFail($spy));
    $tv = $engine->advanceAndView($room, null, true);
    expect($tv['round']['canceled'])->toBeTrue()->and($tv['round']['words'])->toBe([])->and($tv['round']['impostor'])->toBeNull();
});

it('protects the impostor on a tie after at least two votes', function () {
    [$room,$ids,$game,$vote] = socialRoom('impostor', 4);
    $model = Game::findOrFail($game['id']);
    $state = $model->state;
    $state['deadline'] = app(GameEngine::class)->time();
    $model->update(['state' => $state]);
    $vote(0, 0)->assertOk();
    $vote(1, 1)->assertOk();
    $vote(2, 8)->assertOk();
    $vote(3, 8)->assertOk();
    expect($room->players()->findOrFail($state['round']['impostor'])->score)->toBe(65)->and((int) $room->players()->sum('score'))->toBe(65);
});

it('refuses late social votes', function () {
    [$room,$ids,$game,$vote] = socialRoom('social');
    $model = Game::findOrFail($game['id']);
    $state = $model->state;
    $state['deadline'] = app(GameEngine::class)->time();
    $model->update(['state' => $state]);
    $vote(0, 0)->assertConflict();
    expect(app(GameEngine::class)->advanceAndView($room, null, true)['phase'])->toBe('reveal');
});
it('accepts a private affinity pass', function () {
    [$room,$ids,$game,$vote] = socialRoom('affinity');
    $vote(array_search($game['round']['subject'], $ids, true), 8)->assertJsonPath('game.round.canceled', true)->assertJsonPath('game.round.solution', null);
});

it('validates affinity choices and distinct impostor words in the admin editor', function () {
    $this->actingAs(User::factory()->create(['is_admin' => true]));
    $this->postJson('/admin/contents', ['type' => 'impostor', 'published' => true, 'payload' => ['word' => 'Pain', 'other' => 'pain'], 'tag_ids' => []])->assertUnprocessable();
    $this->postJson('/admin/contents', ['type' => 'affinity', 'published' => true, 'payload' => ['question' => 'Choix ?', 'choices' => ['A', 'a', 'B', 'C']], 'tag_ids' => []])->assertUnprocessable();
    $this->postJson('/admin/contents', ['type' => 'social', 'published' => true, 'payload' => ['question' => 'Qui voterait ?', 'correct' => 1], 'tag_ids' => []])->assertCreated()->assertJsonPath('payload', ['question' => 'Qui voterait ?']);
});

it('discards private votes when the chief stops a round', function () {
    [$room, , $game, $vote] = socialRoom();
    $vote(0, 1)->assertOk();
    $engine = app(GameEngine::class);
    $engine->control($room, 'pause');
    $engine->control($room, 'stop');
    expect(Game::findOrFail($game['id'])->state['round']['votes'])->toBeEmpty();
});
