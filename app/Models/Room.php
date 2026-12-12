<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * @property CarbonImmutable|null $empty_since
 * @property CarbonImmutable|null $screen_seen_at
 */
class Room extends Model
{
    protected static function booted(): void
    {
        static::deleted(function (Room $room): void {
            DB::afterCommit(fn () => Storage::disk('local')->deleteDirectory('games/'.$room->id));
        });
    }

    protected $attributes = ['entry_locked' => false, 'chat_enabled' => true];

    protected $fillable = ['code', 'owner_id', 'empty_since', 'point_target', 'screen_seen_at', 'game_setup', 'setup_revision', 'entry_locked', 'chat_enabled'];

    protected function casts(): array
    {
        return ['empty_since' => 'immutable_datetime', 'screen_seen_at' => 'immutable_datetime', 'point_target' => 'integer', 'game_setup' => 'array', 'setup_revision' => 'integer', 'entry_locked' => 'boolean', 'chat_enabled' => 'boolean'];
    }

    /** @return HasMany<RoomPlayer, $this> */
    public function players(): HasMany
    {
        return $this->hasMany(RoomPlayer::class);
    }
}
