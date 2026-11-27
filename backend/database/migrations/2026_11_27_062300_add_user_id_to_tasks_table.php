<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Crée 3 utilisateurs par défaut si la table users est vide
        if (DB::table('users')->count() === 0) {
            $now = now();
            DB::table('users')->insert([
                [
                    'id'         => 1,
                    'name'       => 'Sarah',
                    'email'      => 'sarah@mytasks.local',
                    'password'   => Hash::make('password'),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'id'         => 2,
                    'name'       => 'Youssef',
                    'email'      => 'youssef@mytasks.local',
                    'password'   => Hash::make('password'),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'id'         => 3,
                    'name'       => 'Amira',
                    'email'      => 'amira@mytasks.local',
                    'password'   => Hash::make('password'),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }

        if (!Schema::hasColumn('tasks', 'user_id')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->unsignedBigInteger('user_id')->default(1)->index()->after('id');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('tasks', 'user_id')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn('user_id');
            });
        }
    }
};
