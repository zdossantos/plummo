<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('games', function (Blueprint $table): void {
            // Derive from the authoritative state, including existing games and bulk writes.
            $table->double('tick_at')->nullable()->virtualAs(<<<'SQL'
                CASE WHEN JSON_VALUE(state, '$.phase') = 'paused' THEN NULL
                ELSE COALESCE(JSON_VALUE(state, '$.deadline' RETURNING DOUBLE), 0)
                    - IF(JSON_VALUE(state, '$.bonuses.clock.lastActor') IS NOT NULL
                        AND COALESCE(JSON_VALUE(state, '$.bonuses.clock.lastUsed'), 'false') <> 'true', 2, 0)
                END
                SQL);
            $table->index(['status', 'tick_at', 'room_id']);
        });
        Schema::table('room_players', function (Blueprint $table): void {
            $table->index(['left_at', 'disconnected_at', 'last_seen_at', 'room_id'], 'presence_expiry');
            $table->index(['chat_sent_at', 'room_id']);
        });
    }

    public function down(): void
    {
        Schema::table('room_players', function (Blueprint $table): void {
            $table->dropIndex('presence_expiry');
            $table->dropIndex(['chat_sent_at', 'room_id']);
        });
        Schema::table('games', function (Blueprint $table): void {
            $table->dropIndex(['status', 'tick_at', 'room_id']);
            $table->dropColumn('tick_at');
        });
    }
};
