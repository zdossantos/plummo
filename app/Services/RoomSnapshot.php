<?php

namespace App\Services;

use App\Models\RoomPlayer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** Players and private state captured together under the room lock. No SQL during rendering. */
final readonly class RoomSnapshot
{
    /**
     * @param  Collection<int, RoomPlayer>  $players
     * @param  array<string, mixed>  $state
     */
    public function __construct(private Collection $players, private array $state) {}

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        $state = $this->state;
        $state['room']['ranking'] = $this->ranking($this->roster());

        return $state;
    }

    public function response(Request $request, int $status = 200): JsonResponse
    {
        // Only fingerprint the caller's visible projection. Never hash hidden game data.
        $state = $this->state;
        $roster = $this->roster();
        $ranking = hash('xxh128', serialize($roster));
        $game = hash('xxh128', serialize($state['game']));
        $known = explode('.', (string) $request->header('X-Plummo-Revision'));

        if ($known[0] !== $ranking) {
            $state['room']['ranking'] = $this->ranking($roster);
        }
        if (($known[1] ?? null) === $game) {
            unset($state['game']);
        }

        return response()->json($state, $status, ['X-Plummo-Revision' => $ranking.'.'.$game]);
    }

    /** @return list<array<string, mixed>> */
    private function roster(): array
    {
        return array_values($this->players->map(fn (RoomPlayer $player): array => $player->publicData())->all());
    }

    /**
     * @param  list<array<string, mixed>>  $players
     * @return list<array<string, mixed>>
     */
    private function ranking(array $players): array
    {
        $rank = 0;
        $previous = null;
        array_multisort(array_column($players, 'score'), SORT_DESC, array_column($players, 'id'), SORT_ASC, $players);
        foreach ($players as $index => $player) {
            if ($player['score'] !== $previous) {
                $rank = $index + 1;
                $previous = $player['score'];
            }
            $players[$index]['rank'] = $rank;
        }

        return $players;
    }
}
