<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HostingSubscription extends Model
{
    use HasFactory;

    protected $fillable = [
        'client_id',
        'server_id',
        'service_name',
        'domain_name',
        'server_ip',
        'billing_cycle',
        'currency_code',
        'client_price',
        'provider_cost',
        'renewal_date',
        'status',
        'auto_invoice',
        'notes',
    ];

    protected $appends = ['days_until_renewal', 'is_expiring_soon'];

    protected function casts(): array
    {
        return [
            'client_price' => 'decimal:2',
            'provider_cost' => 'decimal:2',
            'renewal_date' => 'date',
            'auto_invoice' => 'boolean',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function getDaysUntilRenewalAttribute(): int
    {
        if (!$this->renewal_date) return 0;
        return (int)Carbon::now()->startOfDay()->diffInDays($this->renewal_date->startOfDay(), false);
    }

    public function getIsExpiringSoonAttribute(): bool
    {
        $days = $this->days_until_renewal;
        return $days >= 0 && $days <= 7;
    }
}
