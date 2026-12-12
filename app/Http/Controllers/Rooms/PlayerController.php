<?php

namespace App\Http\Controllers\Rooms;

use App\Events\RoomChanged;
use App\Http\Requests\PlayerAppearanceRequest;
use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\GameEngine;
use App\Services\PartyMemories;
use App\Services\RoomSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class PlayerController extends RoomActionController
{
    public function store(PlayerAppearanceRequest $request, string $code): JsonResponse
    {
        $state = $this->rooms->locked($code, function (Room $room) use ($request): RoomSnapshot {
            $player = $this->rooms->join($room, $request, $request->validated());

            return $this->rooms->snapshot($room, $player);
        });

        return $state->response($request, 201);
    }

    public function update(PlayerAppearanceRequest $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            abort_if($player->left_at !== null, 403);
            $player->update($request->validated());
        });
    }

    public function presence(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player): void {
            if ($player->left_at === null) {
                $this->rooms->returnPlayer($room, $player);
            }
        });
    }

    public function returnToRoom(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player): void {
            $this->rooms->returnPlayer($room, $player);
        });
    }

    public function leave(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player): void {
            app(PartyMemories::class)->forget($room, $player->id);
            $player->update(['left_at' => now(), 'waiting' => false, 'ready_revision' => null]);
            app(GameEngine::class)->withdraw($room, $player);
            $this->rooms->refreshPresence($room);
        });
    }

    public function chief(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $this->rooms->requireChief($room, $player);
            $request->validate(['playerId' => ['required', 'integer']], ['playerId.*' => __('rooms.invalid_target')]);
            $target = $room->players()->find($request->integer('playerId'));
            if ($target === null || $target->is($player) || ! $target->connected()) {
                throw ValidationException::withMessages(['playerId' => __('rooms.invalid_target')]);
            }
            $room->update(['owner_id' => $target->id]);
        });
    }

    public function moderation(Request $request, string $code): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request): void {
            $this->rooms->requireChief($room, $player);
            $settings = $request->validate([
                'entry_locked' => ['required_without:chat_enabled', 'boolean'],
                'chat_enabled' => ['required_without:entry_locked', 'boolean'],
            ]);
            $room->update($settings);
            if (! $room->chat_enabled && $room->wasChanged('chat_enabled')) {
                $room->players()->whereNotNull('chat_sent_at')->update(['chat_message' => null, 'chat_sent_at' => null]);
            }
            if ($room->wasChanged(['entry_locked', 'chat_enabled'])) {
                event(new RoomChanged($room->code));
            }
        });
    }

    public function remove(Request $request, string $code, int $player): JsonResponse
    {
        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $chief) use ($player): void {
            $this->rooms->requireChief($room, $chief);
            $target = $room->players()->find($player);
            if ($target === null || $target->id === $chief->id) {
                throw ValidationException::withMessages(['player' => __('rooms.invalid_target')]);
            }

            if ($target->removed_at === null) {
                $target->update([
                    'removed_at' => now(), 'left_at' => now(), 'waiting' => false, 'ready_revision' => null,
                    'chat_message' => null, 'chat_sent_at' => null,
                ]);
                app(PartyMemories::class)->forget($room, $target->id);
                app(GameEngine::class)->withdraw($room, $target);
                event(new RoomChanged($room->code));
            }
        });
    }

    public function close(Request $request, string $code): Response
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): Response {
            $this->rooms->requireChief($room, $this->rooms->requirePlayer($room, $request));
            $game = app(GameEngine::class)->tick($room);
            abort_if($game !== null && $game->state['phase'] !== 'paused', 409);
            $request->validate(['confirm' => ['required', 'accepted']], ['confirm.*' => __('rooms.confirm_close')]);
            $room->delete();

            return response()->noContent();
        });
    }
}
