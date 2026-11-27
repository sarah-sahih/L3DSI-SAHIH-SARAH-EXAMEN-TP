<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('tasks', 'shared_with')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->json('shared_with')->nullable()->after('user_id');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('tasks', 'shared_with')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn('shared_with');
            });
        }
    }
};
