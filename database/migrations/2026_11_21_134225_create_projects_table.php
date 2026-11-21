<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->enum('billing_type', ['fixed', 'hourly'])->default('fixed');
            $table->decimal('rate', 12, 2)->default(0);
            $table->string('currency_code', 10)->default('USD');
            $table->decimal('budget', 12, 2)->default(0);
            $table->decimal('total_hours_logged', 8, 2)->default(0);
            $table->enum('status', ['not_started', 'in_progress', 'review', 'completed', 'on_hold'])->default('in_progress');
            $table->date('start_date')->nullable();
            $table->date('deadline')->nullable();
            $table->integer('progress')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
