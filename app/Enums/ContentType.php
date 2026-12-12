<?php

namespace App\Enums;

enum ContentType: string
{
    case Quiz = 'quiz';
    case BlindTest = 'blind_test';
    case Drawing = 'drawing';
    case Phrase = 'phrase';
    case Tribunal = 'tribunal';
    case Social = 'social';
    case Affinity = 'affinity';
    case Impostor = 'impostor';
    case Bluff = 'bluff';
}
