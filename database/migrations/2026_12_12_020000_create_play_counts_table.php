<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('play_counts', function (Blueprint $table): void {
            $table->date('day');
            $table->string('metric', 64);
            $table->unsignedBigInteger('total');
            $table->primary(['day', 'metric']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('play_counts');
    }
};
