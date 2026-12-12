<?php

namespace App\Services;

use App\Models\RoomPlayer;

final class PartyMissions
{
    /** @param array<string,mixed> $party
     * @param iterable<RoomPlayer> $players
     * @return array<int,string> */
    private function participants(array $party, iterable $players): array
    {
        $names = [];
        foreach ($players as $player) {
            if ($player->connected() && $player->removed_at === null && isset($party['baseline'][$player->id])) {
                $names[$player->id] = $player->name;
            }
        }

        return $names;
    }

    /** @param array<string,mixed> $party
     * @param array<string,mixed> $data
     * @param iterable<RoomPlayer> $players */
    public function action(array &$party, RoomPlayer $player, string $action, array $data, iterable $players): void
    {
        $names = $this->participants($party, $players);
        $id = $player->id;
        abort_unless($party['missions'] && isset($names[$id]), 409);
        if ($action === 'volunteer') {
            abort_unless($party['phase'] === 'playing', 409);
            if ($this->text($party, $id, $names) === null) {
                unset($names[$id]);
                // A missing partner may be replaced only on a fresh request.
                // A previous reveal never grants consent for the replacement.
                if (isset($party['order'])) {
                    $party['order'] = array_values(array_diff($party['order'], [$id]));
                }
                abort_unless(count($names) > 0, 409);
                $tasks = array_keys(trans('party_errors.paired'));
                $party['private'][$id] = ['task' => $tasks[array_rand($tasks)], 'partner' => array_rand($names)];
            }

            return;
        }
        if ($action === 'reveal') {
            abort_unless(in_array($party['phase'], ['playing', 'awards'], true)
                && $this->text($party, $id, $names) !== null, 409);
            if (! in_array($id, $party['order'] ?? [], true)) {
                $party['order'][] = $id;
            }

            return;
        }
        $owner = (int) ($data['owner'] ?? 0);
        abort_unless($action === 'mission_vote' && $party['phase'] === 'awards'
            && $owner !== $id && in_array($owner, $party['order'] ?? [], true)
            && $this->text($party, $owner, $names) !== null
            && ! isset($party['ballots'][$owner][$id]), 409);
        abort_unless(in_array($data['verdict'] ?? null, ['yes', 'no', 'pass'], true), 422);
        $party['ballots'][$owner][$id] = $data['verdict'];
    }

    /** @param array<string,mixed> $party
     * @param array<int,string> $names */
    private function text(array $party, int $id, array $names): ?string
    {
        if (! isset($names[$id], $party['private'][$id])) {
            return null;
        }
        $task = $party['private'][$id];
        // An ongoing party from 0.13 may have an unpaired task.
        if (is_int($task)) {
            return __('party_errors.tasks.'.$task);
        }
        $name = $names[$task['partner']] ?? null;

        if ($name === null) {
            return null;
        }
        $text = __('party_errors.paired.'.$task['task'], ['name' => $name]);

        return is_string($text) ? $text : null;
    }

    /** @param array<string,mixed> $party
     * @param iterable<RoomPlayer> $players */
    public function project(array &$party, ?RoomPlayer $me, iterable $players, bool $screen): void
    {
        $names = $this->participants($party, $players);
        $viewer = $me?->id;
        $party['mission'] = $viewer ? $this->text($party, $viewer, $names) : null;
        $party['reveals'] = [];
        foreach ($party['order'] ?? [] as $id) {
            $text = $this->text($party, $id, $names);
            if ($text === null || (! $screen && ! isset($names[$viewer]))) {
                continue;
            }
            $row = ['player' => $id, 'text' => $text];
            if ($party['phase'] === 'awards') {
                $peers = $names;
                unset($peers[$id]);
                $votes = array_intersect_key($party['ballots'][$id] ?? [], $peers);
                $row['canVote'] = isset($peers[$viewer]) && ! isset($votes[$viewer]);
                $row['result'] = null;
                if ($peers && count($votes) === count($peers)) {
                    $counts = array_count_values($votes);
                    $margin = ($counts['yes'] ?? 0) - ($counts['no'] ?? 0);
                    $row['result'] = $margin > 0 ? 'won' : ($margin < 0 ? 'missed' : 'undecided');
                }
            }
            $party['reveals'][] = $row;
        }
        unset($party['order'], $party['private'], $party['shown'], $party['ballots']);
    }
}
