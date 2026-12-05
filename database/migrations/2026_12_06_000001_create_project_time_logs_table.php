<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_time_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->string('task_description');
            $table->date('log_date');
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->string('status', 20)->default('completed'); // running | paused | completed
            $table->timestamp('started_at')->nullable();
            $table->boolean('is_billable')->default(true);
            $table->timestamps();

            $table->index(['project_id', 'log_date']);
            $table->index(['project_id', 'invoice_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_time_logs');
    }
};
