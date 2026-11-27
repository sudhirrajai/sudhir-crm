<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('servers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('provider', 50)->default('Hetzner'); // Hetzner, DigitalOcean, AWS, Linode, OVH, etc.
            $table->string('ip_address', 45)->nullable();
            $table->string('hostname', 100)->nullable();
            $table->string('specs', 150)->nullable(); // e.g. "4 vCPU / 8GB RAM / 160GB NVMe"
            $table->decimal('monthly_cost', 10, 2)->default(0.00);
            $table->string('currency_code', 10)->default('USD');
            $table->string('status', 20)->default('running'); // running, maintenance, offline
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('servers');
    }
};
