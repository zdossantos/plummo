<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table): void {
            $table->boolean('entry_locked')->default(false);
            $table->boolean('chat_enabled')->default(true);
        });
        Schema::table('room_players', function (Blueprint $table): void {
            $table->timestamp('removed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('room_players', function (Blueprint $table): void {
            $table->dropColumn('removed_at');
        });
        Schema::table('rooms', function (Blueprint $table): void {
            $table->dropColumn(['entry_locked', 'chat_enabled']);
        });
    }
};
