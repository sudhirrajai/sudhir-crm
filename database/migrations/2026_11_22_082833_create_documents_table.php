<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('title', 150);
            $table->string('doc_type', 40)->default('brd'); // brd, proposal, sow, timeline, technical_spec, contract
            $table->foreignId('client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->string('status', 30)->default('draft'); // draft, in_review, approved, signed
            $table->string('version', 20)->default('1.0');
            $table->longText('content')->nullable();
            $table->json('sections')->nullable(); // structured sections
            $table->json('metadata')->nullable(); // extra fields: budget, timeline, deliverables count
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
