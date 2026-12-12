<?php

use App\Models\Game;
use App\Services\RoomChat;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;

uses(DatabaseTransactions::class);

it('counts transitions once, without recording identities, drafts or ballot choices', function () {
    $room = openRoom();
    [$id] = enterRoom($room, 'Private Name');
    $player = $room->players()->findOrFail($id);
    $this->freezeTime();
    $day = now()->toDateString();
    $counts = fn () => DB::table('play_counts')->where('day', $day)->pluck('total', 'metric')->all();
    $before = $counts();
    $p = ['phase' => 'playing', 'mode' => 'express', 'step' => 0, 'id' => 'secret-id', 'program' => ['quiz']];
    $room->update(['party' => $p]);
    $room->update(['party' => [...$p, 'private' => [$id => ['task' => 'hidden']]]]);
    $p['phase'] = 'awards';
    $room->update(['party' => $p]);
    $room->update(['party' => [...$p, 'encoreVotes' => [$id => 'last']]]);
    $room->update(['party' => [...$p, 'encoreVotes' => [$id => 'stop']]]);
    $room->update(['party' => null]);
    app(RoomChat::class)->send($room, $player, 'private chat', null, null);
    $this->travel(4)->seconds();
    app(RoomChat::class)->send($room, $player, '👏', null, null);
    $after = $counts();
    foreach (['party_started', 'party_completed', 'mission_taken', 'encore_poll', 'reaction'] as $key) {
        expect(($after[$key] ?? 0) - ($before[$key] ?? 0))->toBe(1);
    }
    expect(array_diff_key($after, $before))->toHaveCount(count(array_diff(['party_started', 'party_completed', 'mission_taken', 'encore_poll', 'reaction'], array_keys($before))));
    $this->artisan('plummo:stats')->expectsOutputToContain('party_completed')->assertSuccessful();
});

it('counts replays, rounds and elapsed play time before room cleanup', function () {
    $room = openRoom();
    $read = fn () => DB::table('play_counts')->whereDate('day', now())->pluck('total', 'metric');
    $before = $read();
    $this->freezeTime();
    foreach ([1, 2] as $n) {
        Game::create(['type' => 'quiz', 'room_id' => $room->id, 'state' => ['number' => $n], 'settings' => []]);
        if ($n === 1) {
            $this->travel(20)->seconds();
        }
    }
    $room->delete();
    $after = $read();
    foreach (['rooms_closed' => 1, 'duration_seconds' => 20, 'rounds' => 3, 'game_quiz' => 2, 'repeat_quiz' => 1, 'last_quiz' => 1] as $metric => $delta) {
        expect($after->get($metric, 0) - $before->get($metric, 0))->toBe($delta);
    }
});
