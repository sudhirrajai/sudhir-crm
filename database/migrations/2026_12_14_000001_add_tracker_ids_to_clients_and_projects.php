<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->string('tracker_user_id', 64)->nullable()->after('portal_last_login_at');
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->string('tracker_project_id', 64)->nullable()->after('milestones');
            $table->string('tracker_key', 20)->nullable()->after('tracker_project_id');
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn('tracker_user_id');
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['tracker_project_id', 'tracker_key']);
        });
    }
};
