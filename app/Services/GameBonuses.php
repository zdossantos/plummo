<?php

namespace App\Services;

use App\Models\Game;
use App\Models\Room;
use App\Models\RoomPlayer;
use Illuminate\Support\Str;

class GameBonuses
{
    /** @return list<string> */
    public function kinds(string $type): array
    {
        return app(BonusCatalog::class)->kinds($type);
    }

    /** @param array<string, mixed> $state
     * @return array<string, mixed>
     */
    public function transition(Game $game, array $state, string $status): array
    {
        $old = $game->state;
        $bonus = $state['bonuses'] ?? $old['bonuses'] ?? ['enabled' => (bool) ($game->settings['bonuses'] ?? false) && count($state['round']['participants'] ?? []) > 1, 'inventory' => [], 'used' => [], 'defenses' => [], 'effects' => [], 'receipts' => []];
        if (! empty($bonus['traps'])) {
            $players = array_diff($state['round']['participants'] ?? [], $state['excluded'] ?? []);
            $active = array_fill_keys($players, true);
            foreach ($bonus['traps'] as $kind => $traps) {
                $bonus['traps'][$kind] = array_intersect(array_intersect_key($traps, $active), $players);
            }
            $bonus['traps'] = array_filter($bonus['traps']);
        }
        if ($status !== 'active') {
            $bonus['inventory'] = [];
            $bonus['pending'] = [];
            $bonus['effects'] = [];
        } elseif ($bonus['enabled'] && ($state['number'] ?? 0) > ($old['number'] ?? 0)) {
            $bonus['used'] = [];
            $bonus['effects'] = [];
            $bonus['defenses'] = [];
            $bonus['immune'] = $bonus['crown'] ?? null;
            unset($bonus['crown']);
            $bonus['circuit'] = $bonus['eliminated'] = [];
            $bonus['left'] = ($state['total'] ?? $game->settings['rounds'] ?? 1) - $state['number'];
            $bonus['nextDeal'] = $bonus['left'] >= 3 - (($state['number'] - 1) % 3);
            $scores = $this->participantScores($state);
            // Convert obsolete cards before the last deal, without using any answer data.
            if ($bonus['left'] === 0 && in_array($game->type, ['quiz', 'mini_games', 'blind_test'], true)) {
                $rules = app(RivalBonuses::class);
                $snapshot = [...$state, 'bonuses' => $bonus];
                $fallback = count($state['round']['payload']['choices'] ?? []) > 2 ? 'fifty' : 'insurance';
                foreach (array_keys($scores) as $holder) {
                    $cards = $bonus['inventory'][$holder] ?? [];
                    if (isset($bonus['pending'][$holder])) {
                        $cards['pending'] = $bonus['pending'][$holder];
                    }
                    foreach ($cards as $slot => $card) {
                        $kind = $card['kind'];
                        $obsolete = in_array($kind, ['poison', 'pickpocket', 'jackpot'], true)
                            || (in_array($kind, BonusCatalog::CROWN, true) && $rules->target($kind, $holder, $snapshot, $scores) === null);
                        if (! $obsolete) {
                            continue;
                        }
                        if ($slot === 'pending') {
                            $bonus['pending'][$holder]['kind'] = $fallback;
                        } else {
                            $bonus['inventory'][$holder][$slot]['kind'] = $fallback;
                        }
                    }
                }
            }
            // Deal to the leader first so theft eligibility is independent of seat order.
            $author = ($state['trial'] ?? '') === 'author';
            $due = (($state['number'] - 1) % 3 === 0) || ($bonus['deferred'] ?? false);
            $bonus['deferred'] = $due && $author;
            $deal = $author ? [] : $scores;
            arsort($deal);
            foreach (array_keys($deal) as $id) {
                if (! $this->kinds($game->type)) {
                    continue;
                }
                $bonus['inventory'][$id] ??= [];
                if ($due) {
                    $this->give($bonus, $id, $game->type, $scores, $state);
                }
            }
        }
        if ($status === 'active' && $state['phase'] === app(BonusCatalog::class)->phase($game->type) && (($state['number'] ?? 0) > ($old['number'] ?? 0) || (($old['phase'] ?? '') === 'selecting' || ($game->type === 'impostor' && ($old['phase'] ?? '') === 'preparing') || ($state['phase'] === 'answer' && in_array($game->type, MiniGames::TYPES, true) && in_array($old['phase'] ?? '', ['observing', 'writing'], true)) || ($game->type === 'tribunal' && ($old['phase'] ?? '') === 'speaking_second') || ($game->type === 'bluff' && ($old['phase'] ?? '') === 'presenting')))) {
            $state = app(BonusClock::class)->start($game, $state, $bonus);
        }
        $now = app(GameEngine::class)->time();
        $wasFrozen = in_array($old['phase'] ?? '', ['paused', 'resuming', 'artist_missing'], true);
        $frozen = in_array($state['phase'] ?? '', ['paused', 'resuming', 'artist_missing'], true);
        foreach ($bonus['effects'] as &$effect) {
            if ($effect['expiresAt'] === null) {
                continue;
            }
            if ($frozen && ! $wasFrozen) {
                $effect['remaining'] = max(0, $effect['expiresAt'] - $now);
                $effect['elapsed'] = max(0, $now - $effect['startedAt']);
            } elseif (! $frozen && $wasFrozen && isset($effect['remaining'])) {
                $effect['expiresAt'] = $now + $effect['remaining'];
                $effect['startedAt'] = $now - $effect['elapsed'];
                unset($effect['remaining'], $effect['elapsed']);
            }
        }
        unset($effect);
        if ($frozen && ! $wasFrozen && isset($bonus['clock']['frozenUntil'])) {
            $bonus['clock']['freezeRemaining'] = max(0, $bonus['clock']['frozenUntil'] - $now);
        } elseif (! $frozen && $wasFrozen && isset($bonus['clock']['freezeRemaining'])) {
            $bonus['clock']['frozenUntil'] = $now + $bonus['clock']['freezeRemaining'];
            unset($bonus['clock']['freezeRemaining']);
        }
        if (! $frozen) {
            $bonus['effects'] = array_values(array_filter($bonus['effects'], fn ($effect) => $effect['expiresAt'] === null || $effect['expiresAt'] > $now));
        }
        $bonus['receipts'] = array_values(array_filter($bonus['receipts'], fn ($receipt) => $receipt['at'] > $now - 8));
        $bonus['launches'] = array_values(array_filter($bonus['launches'] ?? [], fn ($event) => $event['at'] > $now - 8));
        $state['bonuses'] = $bonus;

        return $state;
    }

    /** @param array<string, mixed> $bonus
     * @param  array<string,mixed>  $state
     * @param  array<int, int>  $scores
     */
    private function give(array &$bonus, int $id, string $type, array $scores, array $state, bool $gift = false): void
    {
        if (! $scores || ! $this->kinds($type) || isset($bonus['pending'][$id])) {
            return;
        }
        $rules = app(RivalBonuses::class);
        $thief = $bonus['traps']['pickpocket'][$id] ?? null;
        if ($thief && isset($scores[$thief]) && ! isset($bonus['pending'][$thief])) {
            unset($bonus['traps']['pickpocket'][$id]);
            $rules->react($bonus, 'pickpocket', $thief);
            $id = $thief;
        }
        $leader = array_search(max($scores), $scores, true);
        $held = array_column($bonus['inventory'][$id] ?? [], 'kind');
        $allow = static function (string $k) use ($held, $gift, $bonus, $state, $type, $id, $leader) {
            if (in_array($k, $held, true) || ($gift && $k === 'pinata')) {
                return false;
            }
            if (in_array($k, ['poison', 'pickpocket'], true) && empty($bonus['nextDeal'])) {
                return false;
            }
            if (in_array($k, ['jackpot', 'vampire'], true) && ($bonus['left'] ?? 0) < 2) {
                return false;
            }
            if (in_array($k, ['steal', 'confiscate'], true) && empty(array_filter($bonus['inventory'][$leader] ?? [], fn ($item) => ! app(BonusCatalog::class)->defense($item['kind'])))) {
                return false;
            }
            if ($k === 'breaker' && empty($bonus['streaks'][$leader])) {
                return false;
            }
            if ($k === 'fifty' && count($state['round']['payload']['choices'] ?? []) < 3) {
                return false;
            }
            if (in_array($k, BonusCatalog::CROWN, true) && ($bonus['immune'] ?? null) === $leader) {
                return false;
            }
            if ($type === 'drawing' && ($state['round']['artist'] ?? null) === $id && in_array($k, ['paint', 'giant', 'stamp', 'clumsy'], true)) {
                return false;
            }

            return true;
        };
        $item = ['id' => (string) Str::uuid(), 'kind' => app(BonusDistribution::class)->choose($type, $id, $scores, null, $allow)];
        if (isset($bonus['traps']['poison'][$id])) {
            $item['poisoned'] = true;
            unset($bonus['traps']['poison'][$id]);
        }
        $rules->grant($bonus, $id, $item);
    }

    /** @param array<string, mixed> $state
     * @return array<int, int>
     */
    private function participantScores(array $state): array
    {
        $scores = [];
        foreach (array_diff($state['round']['participants'], $state['excluded'] ?? []) as $id) {
            $scores[$id] = (int) ($state['scores'][$id] ?? 0);
        }

        return $scores;
    }

    public function use(Room $room, RoomPlayer $player, int $gameId, int $round, string $itemId): void
    {
        $engine = app(GameEngine::class);
        $game = $engine->tick($room);
        abort_unless($game !== null && $game->id === $gameId && $game->state['number'] === $round, 409);
        $state = $game->state;
        $phase = app(BonusCatalog::class)->phase($game->type);
        abort_unless($state['phase'] === $phase && ($state['bonuses']['enabled'] ?? false), 409);
        abort_unless($player->connected() && in_array($player->id, $state['round']['participants'], true) && ! in_array($player->id, $state['excluded'] ?? [], true), 403);
        $bonus = $state['bonuses'];
        $items = $bonus['inventory'][$player->id] ?? [];
        $index = array_search($itemId, array_column($items, 'id'), true);
        abort_if($index === false, 409);
        $kind = $items[$index]['kind'];
        abort_unless(in_array($kind, [...$this->kinds($game->type), ...app(BonusCatalog::class)->legacyKinds($game->type)], true), 409);
        $catalog = app(BonusCatalog::class);
        abort_unless($this->available($game, $player, $kind, $state), 409);
        $targets = $room->players()->get()->filter(fn (RoomPlayer $other) => $other->id !== $player->id && $other->connected() && in_array($other->id, $state['round']['participants'], true) && ! in_array($other->id, $state['excluded'] ?? [], true))->modelKeys();
        abort_if($targets === [], 409);
        $rules = app(RivalBonuses::class);
        if (! empty($items[$index]['poisoned'])) {
            $rules->record($bonus, 'penalty', $player->id, $player->id);
            $rules->react($bonus, 'poison', $player->id);
        }
        array_splice($items, $index, 1);
        if (isset($bonus['pending'][$player->id])) {
            $items[] = $bonus['pending'][$player->id];
            unset($bonus['pending'][$player->id]);
        }
        $bonus['inventory'][$player->id] = $items;
        if ($catalog->defense($kind)) {
            $bonus['defenses'][] = $player->id;
        } else {
            $bonus['used'][] = $player->id;
        }
        $now = $engine->time();
        $bonus['launches'][] = ['id' => (string) Str::uuid(), 'kind' => $kind, 'actorId' => $player->id, 'at' => $now];
        $duration = in_array($kind, BonusCatalog::RIVALS, true) ? null : $catalog->duration($kind, app(BonusClock::class)->duration($game));
        if (in_array($kind, BonusCatalog::RIVALS, true)) {
            $target = $rules->target($kind, $player->id, $state, $this->participantScores($state));
            abort_unless($target !== null && ($target === $player->id || in_array($target, $targets, true)), 409);
            if ($target !== $player->id) {
                $bonus['launches'][array_key_last($bonus['launches'])]['targetId'] = $target;
            }
            $this->launchRival($bonus, $state, $kind, $player->id, $target);
        } elseif ($kind === 'soap') {
            $bonus['effects'] = array_values(array_filter($bonus['effects'], fn ($effect) => $effect['target'] !== $player->id || $catalog->defense($effect['kind'])));
        } elseif ($kind === 'pinata') {
            $scores = $this->participantScores($state);
            foreach ([$player->id, ...$targets] as $id) {
                $this->give($bonus, $id, $game->type, $scores, $state, true);
            }
        } elseif ($catalog->defense($kind)) {
            $this->effect($bonus, $kind, $player->id, $player->id, $duration);
        } elseif ($catalog->shared($kind)) {
            $state = app(BonusClock::class)->apply($game, $state, $bonus, $kind, $player->id);
            $this->effect($bonus, $kind, 0, $player->id, $duration);
            foreach ($bonus['effects'] as &$effect) {
                if ($effect['kind'] === 'freeze' && $effect['target'] === 0) {
                    $effect['expiresAt'] = $bonus['clock']['frozenUntil'] ?? $now;
                }
            }
            unset($effect);
        } else {
            foreach ($targets as $target) {
                if (in_array($kind, ['stamp', 'paint', 'giant', 'clumsy'], true) && $target !== ($state['round']['artist'] ?? null)) {
                    continue;
                }
                $recipient = $this->recipient($bonus, $target, $player->id, in_array($kind, ['stamp', 'paint', 'giant', 'clumsy'], true));
                if ($recipient === null) {
                    continue;
                }
                if ($kind === 'washer' && ! $this->kinds($game->type)) {
                    continue;
                }
                if ($kind === 'washer') {
                    foreach ($bonus['inventory'][$recipient] ?? [] as $index => $item) {
                        $new = ['id' => (string) Str::uuid(), 'kind' => app(BonusDistribution::class)->choose($game->type, $recipient, $this->participantScores($state), $item['kind'])];
                        $bonus['inventory'][$recipient][$index] = $new;
                        $bonus['receipts'][] = [...$new, 'recipientId' => $recipient, 'at' => $now];
                    }
                } elseif ($kind === 'alarm') {
                    foreach ($bonus['effects'] as &$effect) {
                        if ($effect['target'] === $recipient && $effect['expiresAt'] !== null && ! $catalog->defense($effect['kind'])) {
                            $effect['expiresAt'] += min(12, max(0, $effect['expiresAt'] - $now));
                        }
                    }
                    unset($effect);
                    $this->effect($bonus, $kind, $recipient, $player->id, $duration);
                } else {
                    $this->effect($bonus, $kind, $recipient, $player->id, $duration);
                }
            }
        }
        $state['bonuses'] = $bonus;
        $engine->save($game, ['state' => $state]);
    }

    /** @return array<string, mixed> */
    public function view(Game $game, ?RoomPlayer $me, bool $screen): array
    {
        $state = $game->state;
        $now = app(GameEngine::class)->time();
        $bonus = $state['bonuses'] ?? [];
        if ($game->type === 'mini_games' && ($state['trial'] ?? '') === 'author') {
            return [
                'enabled' => false,
                'inventory' => [],
                'pending' => null,
                'effects' => [],
                'receipts' => [],
                'launches' => [],
                'canUse' => false,
                'clock' => null,
            ];
        }
        $phase = app(BonusCatalog::class)->phase($game->type);
        $playing = $state['phase'] === $phase && $game->status === 'active';
        $public = $screen || $me === null;
        $effects = [];
        if ($playing) {
            $artist = $game->type === 'drawing' ? ($state['round']['artist'] ?? null) : null;
            foreach ($bonus['effects'] ?? [] as $effect) {
                if ($effect['expiresAt'] !== null && $effect['expiresAt'] <= $now) {
                    continue;
                }
                $target = $effect['target'];
                $kind = $effect['kind'];
                if ($target !== 0) {
                    if ($public) {
                        $shared = in_array($kind, ['missing_word', 'artist', 'alphabet', 'watch', 'dice', 'squatter', 'photobomb', 'singer', 'jelly', 'strike'], true);
                        $drawing = $game->type === 'drawing' && ($kind === 'bolt' || ($target === $artist && in_array($kind, ['stamp', 'paint', 'giant', 'clumsy'], true)));
                        if (! $shared && ! $drawing) {
                            continue;
                        }
                    } elseif ($target !== $me->id) {
                        continue;
                    }
                }
                unset($effect['target']);
                if ($public) {
                    $effects[$kind] ??= $effect;
                } else {
                    $effects[] = $effect;
                }
            }
        }

        $deltas = $state['phase'] === 'reveal' ? ($state['round']['bonusDeltas'] ?? []) : [];
        if (! $screen && $me) {
            $deltas = array_intersect_key($deltas, [$me->id => true]);
        }
        $pending = $screen || $me === null ? null : ($bonus['pending'][$me->id] ?? null);
        unset($pending['poisoned']);

        return [
            'eliminated' => $playing && ! $screen && $me ? ($bonus['eliminated'][$me->id] ?? []) : [],
            'deltas' => $deltas,
            'clock' => $playing && ($bonus['clock']['frozenUntil'] ?? 0) > $now ? ['frozenValue' => (int) ceil($bonus['clock']['frozenValue'])] : null,
            'pending' => $pending,
            'launches' => array_values(array_filter($bonus['launches'] ?? [], fn ($event) => $event['at'] > $now - 8)),
            'enabled' => ($bonus['enabled'] ?? false) && ($this->kinds($game->type) !== [] || ! empty($bonus['inventory']) || ! empty($bonus['effects'])),
            'inventory' => $screen || $me === null ? [] : array_map(fn ($item) => [
                'id' => $item['id'],
                'kind' => $item['kind'],
                'canUse' => $playing && $this->available($game, $me, $item['kind'], $state),
            ], $bonus['inventory'][$me->id] ?? []),
            'canUse' => $playing && $me?->connected() && in_array($me->id, $state['round']['participants'], true) && ! in_array($me->id, $state['excluded'] ?? [], true),
            'effects' => array_values($effects),
            'receipts' => array_values(array_filter($bonus['receipts'] ?? [], fn ($receipt) => $receipt['at'] > $now - 8 && ($screen || $receipt['recipientId'] === $me?->id))),
        ];
    }

    /** @param array<string,mixed> $b
     * @param array<string,mixed> $state */
    private function launchRival(array &$b, array $state, string $kind, int $source, int $target): void
    {
        $rules = app(RivalBonuses::class);
        $scores = $this->participantScores($state);
        if ($source !== $target) {
            if (in_array($kind, BonusCatalog::CROWN, true)) {
                $b['crown'] = $target;
            }
            foreach ($b['traps']['mine'] ?? [] as $owner => $actor) {
                if ($owner === $source || ! isset($scores[$owner])) {
                    continue;
                }
                unset($b['traps']['mine'][$owner]);
                $rules->record($b, 'penalty', $actor, $source);
                $rules->react($b, 'mine', $actor);
                break;
            }
            if (isset($b['traps']['sabotage'][$source])) {
                $rules->react($b, 'sabotage', $b['traps']['sabotage'][$source]);
                unset($b['traps']['sabotage'][$source]);
                [$source,$target] = [$target, $source];
            } else {
                if ($this->has($b, $target, 'shell')) {
                    $rules->react($b, 'shell', $target);

                    return;
                }
                $recipient = $this->recipient($b, $target, $source);
                if ($recipient === null) {
                    return;
                }
                if ($recipient === $source) {
                    [$source,$target] = [$target, $source];
                }
            }
            if (isset($b['traps']['karma'][$target])) {
                unset($b['traps']['karma'][$target]);
                $rules->react($b, 'karma', $target);
                $rules->record($b, 'penalty', $target, $source);
            }
        } elseif (in_array($kind, ['comeback', 'second_life', 'insurance', 'jackpot', 'fifty'], true)) {
            foreach ($b['traps']['reflect'] ?? [] as $owner => $actor) {
                if ($owner === $source || ! isset($scores[$owner]) || $rules->target($kind, $owner, [...$state, 'bonuses' => $b], $scores) === null) {
                    continue;
                }
                unset($b['traps']['reflect'][$owner]);
                $rules->react($b, 'reflect', $owner);
                $rules->apply($b, $state, $kind, $owner, $owner);
                $this->effect($b, $kind, $owner, $owner, null);
            }
        }
        $rules->apply($b, $state, $kind, $source, $target);
        $this->effect($b, $kind, $target, $source, null);
    }

    /** @param array<string,mixed> $state */
    private function available(Game $game, RoomPlayer $player, string $kind, array $state): bool
    {
        $bonus = $state['bonuses'] ?? [];
        $catalog = app(BonusCatalog::class);
        if (($game->type === 'mini_games' && ($state['trial'] ?? '') === 'author') || ! ($bonus['enabled'] ?? false) || $state['phase'] !== $catalog->phase($game->type) || ! $player->connected() || ! in_array($player->id, $state['round']['participants'], true) || in_array($player->id, $state['excluded'] ?? [], true)) {
            return false;
        }
        if (in_array($kind, BonusCatalog::RIVALS, true)) {
            if ($kind === 'revenge' && isset($bonus['circuit'][$player->id])) {
                return false;
            }
            if (isset($bonus['circuit'][$player->id]) && ! in_array($kind, BonusCatalog::SELF, true)) {
                return false;
            }
            if (in_array($kind, ['poison', 'pickpocket'], true) && empty($bonus['nextDeal'])) {
                return false;
            }
            if ($kind === 'jackpot' && ($bonus['left'] ?? 0) < 2) {
                return false;
            }
            if (app(RivalBonuses::class)->target($kind, $player->id, $state, $this->participantScores($state)) === null) {
                return false;
            }
        }
        if ($kind === 'artist') {
            $choices = $state['round']['payload']['choices'];
            if (count(array_unique(array_map(fn ($v) => explode(' — ', $v)[0], $choices))) !== count($choices)) {
                return false;
            }
        }
        if ($game->type === 'drawing' && in_array($kind, ['stamp', 'paint', 'giant', 'clumsy'], true)) {
            foreach (['stamp', 'paint', 'giant', 'clumsy'] as $tool) {
                if ($this->has($bonus, $state['round']['artist'], $tool)) {
                    return false;
                }
            }
        }
        if ($catalog->defense($kind)) {
            return count(array_filter($bonus['defenses'] ?? [], fn ($id) => $id === $player->id)) < 2;
        }
        if (in_array($player->id, $bonus['used'] ?? [], true) || $this->has($bonus, $player->id, 'lock') || $this->has($bonus, $player->id, 'strike')) {
            return false;
        }
        if (in_array($kind, ['stamp', 'paint', 'giant', 'clumsy'], true) && ($state['round']['artist'] ?? null) === $player->id) {
            return false;
        }
        if ($kind === 'borrow' && (in_array($game->type, ['drawing', 'tribunal'], true) ? ($state['tour'] >= $game->settings['rounds'] && ($state['queue'] ?? []) === []) : $state['number'] >= (in_array($game->type, ['affinity', 'confession'], true) ? $state['total'] : $game->settings['rounds']))) {
            return false;
        }

        return true;
    }

    /** @param array<string, mixed> $bonus */
    private function has(array $bonus, int $target, string $kind): bool
    {
        foreach ($bonus['effects'] ?? [] as $effect) {
            if ($effect['target'] === $target && $effect['kind'] === $kind && ($effect['expiresAt'] === null || $effect['expiresAt'] > app(GameEngine::class)->time())) {
                return true;
            }
        }

        return false;
    }

    /** @param array<string, mixed> $bonus */
    private function recipient(array &$bonus, int $target, int $sender, bool $artistOnly = false): ?int
    {
        foreach (['shield', 'boomerang'] as $kind) {
            foreach ($bonus['effects'] as $index => $effect) {
                if ($effect['target'] === $target && $effect['kind'] === $kind) {
                    array_splice($bonus['effects'], $index, 1);
                    $bonus['launches'][] = ['id' => (string) Str::uuid(), 'kind' => $kind, 'actorId' => $target, 'at' => app(GameEngine::class)->time(), 'reaction' => true, 'deflected' => $artistOnly && $kind === 'boomerang'];

                    return $kind === 'shield' || $artistOnly ? null : $sender;
                }
            }
        }

        return $target;
    }

    /** @param array<string, mixed> $bonus */
    private function effect(array &$bonus, string $kind, int $target, int $sender, ?int $duration): void
    {
        if ($this->has($bonus, $target, $kind)) {
            return;
        }
        $now = app(GameEngine::class)->time();
        if ($duration !== null && $this->has($bonus, $target, 'alarm')) {
            $duration += min(12, $duration);
        }
        $bonus['effects'][] = ['id' => (string) Str::uuid(), 'kind' => $kind, 'target' => $target, 'actorId' => $sender, 'startedAt' => $now, 'expiresAt' => $duration === null ? null : $now + $duration];
    }

    public function replace(Room $room, RoomPlayer $player, int $gameId, int $round, string $itemId, ?string $replaceId): void
    {
        $engine = app(GameEngine::class);
        $game = $engine->tick($room);
        abort_unless($game !== null && $game->id === $gameId && $game->status === 'active' && $game->state['number'] === $round, 409);
        abort_unless($player->connected() && in_array($player->id, $game->state['round']['participants'], true) && ! in_array($player->id, $game->state['excluded'] ?? [], true), 403);
        $state = $game->state;
        $bonus = $state['bonuses'];
        $pending = $bonus['pending'][$player->id] ?? null;
        abort_unless($pending !== null && $pending['id'] === $itemId && in_array($pending['kind'], [...$this->kinds($game->type), ...app(BonusCatalog::class)->legacyKinds($game->type)], true), 409);
        if ($replaceId !== null) {
            $index = array_search($replaceId, array_column($bonus['inventory'][$player->id], 'id'), true);
            abort_if($index === false, 409);
            $bonus['inventory'][$player->id][$index] = $pending;
        }
        unset($bonus['pending'][$player->id]);
        $state['bonuses'] = $bonus;
        $engine->save($game, ['state' => $state]);
    }

    public function drawingEffect(Game $game, string $kind): bool
    {
        return $this->has($game->state['bonuses'] ?? [], $game->state['round']['artist'], $kind);
    }

    /** @param list<array{float, float}> $points
     * @return list<array{float, float}>
     */
    public function strokePoints(array $points, bool $clumsy): array
    {
        return $clumsy ? array_map(fn ($p) => [min(1, max(0, $p[0] + 0.024 * sin($p[1] * 90))), min(1, max(0, $p[1] + 0.036 * sin($p[0] * 70)))], $points) : $points;
    }

    public function paint(Game $game, string $color): string
    {
        foreach ($game->state['bonuses']['effects'] ?? [] as $effect) {
            if ($effect['kind'] === 'paint' && in_array($effect['target'], [0, $game->state['round']['artist']], true) && $effect['expiresAt'] > app(GameEngine::class)->time()) {
                return $color === '#281739' ? $color : '#f05a78';
            }
        }

        return $color;
    }

    public function phrase(Game $game, int $author, string $suffix): string
    {
        $effects = $game->state['bonuses']['effects'] ?? [];
        $kinds = array_column(array_filter($effects, fn ($effect) => $effect['target'] === $author), 'kind');
        if (in_array('accent', $kinds, true)) {
            $suffix = strtr($suffix, ['r' => 'w', 'R' => 'W']);
        }
        if (in_array('sneeze', $kinds, true)) {
            $words = preg_split('/\s+/u', trim($suffix), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            array_splice($words, (int) ceil(count($words) / 2), 0, ['ATCHOUM !']);
            $suffix = implode(' ', $words);
        }

        if (in_array('translator', $kinds, true)) {
            $suffix = preg_replace_callback('/\b(manger|maison|ami|amis|argent|voiture|chat|chien|dormir|beau|belle|travail|eat|house|friend|friends|money|car|cat|dog|sleep|beautiful|work)\b/iu', fn ($m) => __('rooms.bonus_word_'.(['eat' => 'manger', 'house' => 'maison', 'friend' => 'ami', 'friends' => 'amis', 'money' => 'argent', 'car' => 'voiture', 'cat' => 'chat', 'dog' => 'chien', 'sleep' => 'dormir', 'beautiful' => 'beau', 'work' => 'travail'][mb_strtolower($m[0])] ?? mb_strtolower($m[0]))), $suffix) ?? $suffix;
        }
        if (in_array('advert', $kinds, true)) {
            $suffix .= ' — '.__('rooms.bonus_sponsor');
        }

        return $suffix;
    }
}
