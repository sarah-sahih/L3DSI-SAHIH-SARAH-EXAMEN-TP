<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('tasks', function (Blueprint $table) {
            $table->text('photo_uri')->nullable();
            $table->json('attachments')->nullable();
            $table->dateTime('reminder_at')->nullable();
            $table->decimal('location_lat', 10, 7)->nullable();
            $table->decimal('location_lng', 10, 7)->nullable();
            $table->string('location_address')->nullable();
        });
    }

    public function down(): void {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn([
                'photo_uri', 'attachments', 'reminder_at', 'location_lat',
                'location_lng', 'location_address',
            ]);
        });
    }
};
