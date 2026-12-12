<?php

namespace App\Services;

use InvalidArgumentException;

final class GameModes
{
    /** @var array<string, class-string<GameMode>> */
    private const array HANDLERS = [
        'quiz' => ChoiceGame::class,
        'blind_test' => ChoiceGame::class,
        'drawing' => DrawingGame::class,
        'phrase' => PhraseGame::class,
        'mini_games' => MiniGames::class,
        'tribunal' => TribunalGame::class,
        'bluff' => BluffGame::class,
        'social' => SocialGame::class,
        'affinity' => SocialGame::class,
        'impostor' => SocialGame::class,
        'chain' => ChainGame::class,
        'confession' => MiniGames::class,
        'connection' => MiniGames::class,
    ];

    /** @return list<string> */
    public static function types(): array
    {
        return array_keys(self::HANDLERS);
    }

    public static function minimum(string $type): int
    {
        return config()->integer("game_modes.$type.minimum");
    }

    public static function for(string $type): GameMode
    {
        return app(self::HANDLERS[$type] ?? throw new InvalidArgumentException('Unknown game mode.'));
    }
}
