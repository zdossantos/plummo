<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

/**
 * @property CarbonImmutable $last_seen_at
 * @property CarbonImmutable|null $disconnected_at
 * @property CarbonImmutable|null $left_at
 * @property CarbonImmutable|null $chat_sent_at
 * @property list<string> $accessories
 */
class RoomPlayer extends Model
{
    protected $fillable = ['room_id', 'identity_hash', 'name', 'color', 'accessories', 'score', 'last_seen_at', 'connected_since', 'disconnected_at', 'left_at', 'waiting', 'removed_at', 'chat_message', 'chat_sent_at', 'ready_revision'];

    protected $hidden = ['identity_hash'];

    /** @return Attribute<CarbonImmutable|null, string|null> */
    protected function chatSentAt(): Attribute
    {
        return Attribute::make(
            set: fn ($value) => $value === null ? null : $this->asDateTime($value)->format('Y-m-d H:i:s.u'),
        );
    }

    protected function casts(): array
    {
        return [
            'accessories' => 'array',
            'last_seen_at' => 'immutable_datetime',
            'connected_since' => 'immutable_datetime',
            'disconnected_at' => 'immutable_datetime',
            'left_at' => 'immutable_datetime',
            'removed_at' => 'immutable_datetime',
            'waiting' => 'boolean',
            'chat_sent_at' => 'immutable_datetime',
            'score' => 'integer',
            'ready_revision' => 'integer',
        ];
    }

    /** @param array<string, mixed> $state */
    public function eligibleForRound(array $state): bool
    {
        return $this->connected() && in_array($this->id, $state['round']['participants'] ?? [], true)
            && ! in_array($this->id, $state['excluded'] ?? [], true);
    }

    public function connected(): bool
    {
        return $this->left_at === null && ! $this->waiting && $this->disconnected_at === null;
    }

    public function occupiesPlace(): bool
    {
        return $this->left_at === null && ! $this->waiting &&
            ($this->disconnected_at === null || $this->disconnected_at->addMinutes(2)->isFuture());
    }

    public function status(): string
    {
        return match (true) {
            $this->left_at !== null => 'left',
            $this->waiting => 'waiting',
            $this->disconnected_at !== null => 'disconnected',
            default => 'connected',
        };
    }

    /** @return array{id: int, name: string, color: string, accessories: list<string>, score: int, status: string, ready: bool, chat: array{message: string, expiresAt: float}|null} */
    public function publicData(bool $chatVisible = false): array
    {
        return ['id' => $this->id, 'name' => $this->removed_at === null ? $this->name : __('rooms.removed_player'), 'color' => $this->color,
            'accessories' => $this->accessories, 'score' => $this->score, 'status' => $this->status(), 'ready' => $this->connected() && $this->ready_revision !== null,
            'chat' => $chatVisible && $this->connected() && $this->chat_sent_at?->addSeconds(5)->gt(now()) ? ['message' => $this->chat_message, 'expiresAt' => (float) $this->chat_sent_at->addSeconds(5)->format('U.u')] : null];
    }
}
