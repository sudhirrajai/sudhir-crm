<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Client extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'company_name',
        'email',
        'phone',
        'currency_code',
        'address',
        'city',
        'country',
        'tax_id',
        'payment_terms',
        'status',
        'notes',
        'portal_enabled',
        'portal_password',
        'portal_token',
        'portal_last_login_at',
        'tracker_user_id',
    ];

    protected $hidden = [
        'portal_password',
        'portal_token',
    ];

    protected $appends = [
        'has_portal_password',
    ];

    public function getHasPortalPasswordAttribute(): bool
    {
        return !empty($this->portal_password);
    }

    protected function casts(): array
    {
        return [
            'portal_enabled' => 'boolean',
            'portal_last_login_at' => 'datetime',
        ];
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function deals(): HasMany
    {
        return $this->hasMany(Deal::class);
    }
}
