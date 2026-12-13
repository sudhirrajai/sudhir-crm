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
        'tasks',
        'milestones',
        'tracker_project_id',
        'tracker_key',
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
            'tasks' => 'array',
            'milestones' => 'array',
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

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function files(): HasMany
    {
        return $this->hasMany(CrmFile::class);
    }

    public function timeLogs(): HasMany
    {
        return $this->hasMany(ProjectTimeLog::class)->orderBy('log_date', 'desc')->orderBy('id', 'desc');
    }
}
