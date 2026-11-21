<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    use HasFactory;

    protected $fillable = [
        'client_id',
        'name',
        'description',
        'billing_type',
        'rate',
        'currency_code',
        'budget',
        'total_hours_logged',
        'status',
        'start_date',
        'deadline',
        'progress',
    ];

    protected function casts(): array
    {
        return [
            'rate' => 'decimal:2',
            'budget' => 'decimal:2',
            'total_hours_logged' => 'decimal:2',
            'progress' => 'integer',
            'start_date' => 'date',
            'deadline' => 'date',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }
}
