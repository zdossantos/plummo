<?php

return json_decode((string) file_get_contents(resource_path('game-modes.json')), true, flags: JSON_THROW_ON_ERROR);
