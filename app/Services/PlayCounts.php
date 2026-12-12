<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Support\Facades\DB;

final class PlayCounts
{
    public static function listen(): void
    {
        Room::updated(function (Room $room): void {
            if (! $room->wasChanged('party')) {
                return;
            }
            $p = $room->party;
            $old = $room->getOriginal('party');
            if (($p['mode'] ?? null) === 'free') {
                return;
            }
            if (($p['phase'] ?? null) === 'playing' && ($p['step'] ?? 0) === 0 && ($old['phase'] ?? null) !== 'playing') {
                self::add('party_started');
            }
            if (($p['phase'] ?? null) === 'awards' && ($old['phase'] ?? null) !== 'awards') {
                self::add('party_completed');
            }
            if (empty($old['encoreVotes']) && ! empty($p['encoreVotes'])) {
                self::add('encore_poll');
            }
            if (count($p['private'] ?? []) > count($old['private'] ?? [])) {
                self::add('mission_taken');
            }
        });
        RoomPlayer::updated(function (RoomPlayer $player): void {
            if ($player->wasChanged('chat_sent_at') && in_array($player->getAttribute('chat_message'), ['😂', '😱', '👏', '🤡', '❤️', '🔥', '👀', '💀'], true)) {
                self::add('reaction');
            }
        });
        Game::created(function (Game $game): void {
            self::add('game_'.$game->type);
            if (Game::where('room_id', $game->room_id)->where('id', '<', $game->id)->where('type', $game->type)->exists()) {
                self::add('repeat_'.$game->type);
            }
        });
        Room::deleting(function (Room $room): void {
            $games = Game::where('room_id', $room->id);
            $last = (clone $games)->latest('id')->first(['type', 'created_at', 'updated_at']);
            if (! $last) {
                return;
            }
            $first = $games->min('created_at');
            self::add('rooms_closed');
            self::add('duration_seconds', max(0, strtotime((string) $last->updated_at) - strtotime((string) $first)));
            self::add('rounds', (int) $games->sum('state->number'));
            self::add('last_'.$last->type);
        });
    }

    public static function encorePrepared(): void
    {
        self::add('encore_prepared');
    }

    private static function add(string $metric, int $value = 1): void
    {
        $day = now()->toDateString();
        DB::afterCommit(static function () use ($metric, $day, $value): void {
            // The counters are best effort and must never reject a game action.
            rescue(static fn () => DB::statement('INSERT INTO play_counts (day,metric,total) VALUES (?,?,?) ON DUPLICATE KEY UPDATE total=total+?', [$day, $metric, $value, $value]));
        });
    }
}
