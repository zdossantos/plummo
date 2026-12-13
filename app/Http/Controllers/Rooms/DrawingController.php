<?php

namespace App\Http\Controllers\Rooms;

use App\Models\Room;
use App\Models\RoomPlayer;
use App\Services\DrawingGame;
use App\Services\RoomService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DrawingController extends RoomActionController
{
    public function __construct(RoomService $rooms, private DrawingGame $drawing)
    {
        parent::__construct($rooms);
    }

    public function action(Request $request, string $code, string $action): JsonResponse
    {
        abort_unless(in_array($action, ['choose', 'guess', 'skip', 'stroke', 'clear', 'undo'], true), 404);

        return $this->asPlayer($request, $code, function (Room $room, RoomPlayer $player) use ($request, $action): void {
            $rules = self::ROUND_RULES;
            if ($action === 'choose') {
                $rules['choice'] = ['required', 'integer', 'min:0', 'max:2'];
            }
            if ($action === 'guess') {
                $rules['guess'] = ['required', 'string', 'max:150'];
            }
            if (in_array($action, ['stroke', 'clear', 'undo'], true)) {
                $rules['revision'] = ['required', 'integer', 'min:0'];
            }
            if ($action === 'stroke') {
                $rules += [
                    'id' => ['required', 'integer', 'min:1', 'max:100'],
                    'offset' => ['required', 'integer', 'min:0', 'max:10000'],
                    'color' => ['required', Rule::in([
                        ...json_decode((string) file_get_contents(resource_path('js/assets/ink.json')), true, flags: JSON_THROW_ON_ERROR),
                        '#35236b', '#f05a78', '#4a83e8', '#30a080', '#f5b83d', '#ffffff',
                    ])],
                    'tool' => ['sometimes', 'required', 'in:brush,fill,erase'],
                    'width' => ['required', 'integer', 'min:2', $request->input('tool') === 'erase' ? 'max:36' : 'max:12'],
                    'points' => ['required', 'array', 'min:1', $request->input('tool') === 'fill' ? 'max:1' : 'max:200', 'list'],
                    'spans' => ['required_if:tool,fill', 'prohibited_unless:tool,fill', 'array', 'min:1', 'max:10000', 'list'],
                    'spans.*' => ['required', 'array', 'size:3', 'list'],
                    'spans.*.0' => ['required', 'integer', 'between:0,499'],
                    'spans.*.1' => ['required', 'integer', 'between:0,499'],
                    'spans.*.2' => ['required', 'integer', 'between:1,500'],
                    'points.*' => ['required', 'array', 'size:2', 'list'],
                    'points.*.*' => ['required', 'numeric', 'between:0,1'],
                ];
            }
            $values = $request->validate($rules);
            match ($action) {
                'choose' => $this->drawing->choose($room, $player, $values['choice'], $values['game_id'], $values['round']),
                'guess' => $this->drawing->guess($room, $player, $values['guess'], $values['game_id'], $values['round']),
                'skip' => $this->drawing->skip($room, $player, $values['game_id'], $values['round']),
                default => $this->drawing->canvas($room, $player, $action, $values),
            };
        });
    }
}
