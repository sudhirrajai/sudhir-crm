<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hosting_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('clients')->cascadeOnDelete();
            $table->foreignId('server_id')->nullable()->constrained('servers')->nullOnDelete();
            $table->string('service_name', 100); // e.g. "Shared cPanel Hosting", "Docker Node S2"
            $table->string('domain_name', 150)->nullable();
            $table->string('server_ip', 45)->nullable();
            $table->string('billing_cycle', 20)->default('monthly'); // monthly, quarterly, semi_annual, annual
            $table->string('currency_code', 10)->default('USD');
            $table->decimal('client_price', 10, 2)->default(0.00);
            $table->decimal('provider_cost', 10, 2)->default(0.00);
            $table->date('renewal_date');
            $table->string('status', 20)->default('active'); // active, expiring_soon, expired, suspended
            $table->boolean('auto_invoice')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hosting_subscriptions');
    }
};
