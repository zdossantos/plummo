<?php

namespace App\Services;

final class PartyInterlude
{
    /** @param list<int> $players */
    public function cue(string $party, int $step, array $players, ?int $viewer): string
    {
        $seed = (int) hexdec(substr(hash('sha256', $party), 0, 7));
        if ($seed % 10 === 0 && $step === intdiv($seed, 10) % 2 && count($players) >= 2) {
            sort($players);

            return $viewer === $players[intdiv($seed, 20) % count($players)]
                ? ['penguin', 'robot', 'cat'][intdiv($seed, 1000) % 3]
                : 'mime';
        }

        return ['pose', 'wave', 'mirror', 'clap'][($seed + $step) % 4];
    }
}
