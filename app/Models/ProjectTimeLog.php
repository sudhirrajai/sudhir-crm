<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectTimeLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'project_id',
        'invoice_id',
        'task_description',
        'log_date',
        'duration_seconds',
        'status',
        'started_at',
        'is_billable',
    ];

    protected function casts(): array
    {
        return [
            'log_date' => 'date:Y-m-d',
            'duration_seconds' => 'integer',
            'started_at' => 'datetime',
            'is_billable' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }
}
