<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * @property array<string, mixed>|null $party
 * @property array<string, mixed>|null $memories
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

    protected $fillable = ['code', 'owner_id', 'empty_since', 'point_target', 'screen_seen_at', 'game_setup', 'setup_revision', 'entry_locked', 'chat_enabled', 'party', 'memories'];

    protected function casts(): array
    {
        return ['empty_since' => 'immutable_datetime', 'screen_seen_at' => 'immutable_datetime', 'point_target' => 'integer', 'game_setup' => 'array', 'setup_revision' => 'integer', 'entry_locked' => 'boolean', 'party' => 'array', 'memories' => 'array', 'chat_enabled' => 'boolean'];
    }

    public function targetReached(): bool
    {
        return $this->point_target !== null && (int) $this->players()->max('score') >= $this->point_target;
    }

    /** Apply a completed round under the room lock, before saving the game.
     * @param  array<string, mixed>  $state
     */
    public function creditRound(array &$state): void
    {
        $awards = array_filter($state['round']['awards']);
        if (! $awards) {
            return;
        }
        $cases = [];
        $bindings = [];
        foreach ($awards as $id => $points) {
            $state['scores'][$id] = ($state['scores'][$id] ?? 0) + $points;
            $cases[] = 'WHEN ? THEN ?';
            $bindings[] = $id;
            $bindings[] = $points;
        }
        $ids = implode(',', array_fill(0, count($awards), '?'));
        DB::update('UPDATE room_players SET score = score + CASE id '.implode(' ', $cases)." END, updated_at = ? WHERE room_id = ? AND id IN ($ids)",
            [...$bindings, now(), $this->id, ...array_keys($awards)]);
    }

    public function participating(RoomPlayer $player): bool
    {
        $party = $this->party;

        return $player->connected() && (($party['phase'] ?? null) !== 'playing' || in_array($player->id, $party['ready'], true));
    }

    /** @return Collection<int, RoomPlayer> */
    public function connectedPlayers(): Collection
    {
        return $this->players()->whereNull('left_at')->whereNull('disconnected_at')
            ->where('waiting', false)->orderBy('id')->get();
    }

    /** @return HasMany<RoomPlayer, $this> */
    public function players(): HasMany
    {
        return $this->hasMany(RoomPlayer::class);
    }
}
