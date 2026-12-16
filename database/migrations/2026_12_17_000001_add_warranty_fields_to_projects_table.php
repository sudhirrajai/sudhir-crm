<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->date('warranty_start_date')->nullable()->after('deadline');
            $table->date('warranty_end_date')->nullable()->after('warranty_start_date');
            $table->boolean('hosting_warranty_enabled')->default(false)->after('warranty_end_date');
            $table->unsignedSmallInteger('hosting_warranty_months')->default(6)->after('hosting_warranty_enabled');
            $table->longText('warranty_terms')->nullable()->after('hosting_warranty_months');
            $table->string('warranty_token', 64)->nullable()->unique()->after('warranty_terms');
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn([
                'warranty_start_date',
                'warranty_end_date',
                'hosting_warranty_enabled',
                'hosting_warranty_months',
                'warranty_terms',
                'warranty_token',
            ]);
        });
    }
};
