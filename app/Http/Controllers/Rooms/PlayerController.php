<?php

namespace App\Http\Controllers\Rooms;

use App\Events\RoomChanged;
use App\Http\Controllers\Controller;
use App\Http\Requests\PlayerAppearanceRequest;
use App\Models\Room;
use App\Services\GameEngine;
use App\Services\PartyMemories;
use App\Services\RoomService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class PlayerController extends Controller
{
    public function __construct(private RoomService $rooms) {}

    public function store(PlayerAppearanceRequest $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->join($room, $request, $request->validated());

            return response()->json($this->rooms->state($room, $player), 201);
        });
    }

    public function update(PlayerAppearanceRequest $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->requirePlayer($room, $request);
            $player->update($request->validated());

            return response()->json($this->rooms->state($room, $player));
        });
    }

    public function presence(Request $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->requirePlayer($room, $request);
            if ($player->left_at === null) {
                $this->rooms->returnPlayer($room, $player);
            }

            return response()->json($this->rooms->state($room, $player));
        });
    }

    public function returnToRoom(Request $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->returnPlayer($room, $this->rooms->requirePlayer($room, $request));

            return response()->json($this->rooms->state($room, $player));
        });
    }

    public function leave(Request $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->requirePlayer($room, $request);
            app(PartyMemories::class)->forget($room, $player->id);
            $player->update(['left_at' => now(), 'waiting' => false, 'ready_revision' => null]);
            app(GameEngine::class)->withdraw($room, $player);
            $this->rooms->refreshPresence($room);

            return response()->json($this->rooms->state($room, $player));
        });
    }

    public function chief(Request $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $this->rooms->requireChief($room, $this->rooms->requirePlayer($room, $request));
            $request->validate(['playerId' => ['required', 'integer']], ['playerId.*' => __('rooms.invalid_target')]);
            $target = $room->players()->find($request->integer('playerId'));
            if ($target === null || ! $target->connected()) {
                throw ValidationException::withMessages(['playerId' => __('rooms.invalid_target')]);
            }
            $room->update(['owner_id' => $target->id]);

            return response()->json($this->rooms->state($room, $this->rooms->recognized($room, $request)));
        });
    }

    public function moderation(Request $request, string $code): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request): JsonResponse {
            $player = $this->rooms->requirePlayer($room, $request);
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

            return response()->json($this->rooms->state($room, $player));
        });
    }

    public function remove(Request $request, string $code, int $player): JsonResponse
    {
        return $this->rooms->locked($code, function (Room $room) use ($request, $player): JsonResponse {
            $chief = $this->rooms->requirePlayer($room, $request);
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

            return response()->json($this->rooms->state($room, $chief));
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
