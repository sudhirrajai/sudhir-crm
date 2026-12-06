<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Server extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'provider',
        'ip_address',
        'hostname',
        'specs',
        'monthly_cost',
        'currency_code',
        'status',
        'purchase_date',
        'expiry_date',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'monthly_cost' => 'decimal:2',
            'purchase_date' => 'date:Y-m-d',
            'expiry_date' => 'date:Y-m-d',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(HostingSubscription::class);
    }
}
