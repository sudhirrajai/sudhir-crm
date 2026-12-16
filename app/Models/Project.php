<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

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
        'warranty_start_date',
        'warranty_end_date',
        'hosting_warranty_enabled',
        'hosting_warranty_months',
        'warranty_terms',
        'warranty_token',
    ];

    protected $appends = ['warranty_summary'];

    protected function casts(): array
    {
        return [
            'rate' => 'decimal:2',
            'budget' => 'decimal:2',
            'total_hours_logged' => 'decimal:2',
            'progress' => 'integer',
            'start_date' => 'date',
            'deadline' => 'date',
            'warranty_start_date' => 'date',
            'warranty_end_date' => 'date',
            'hosting_warranty_enabled' => 'boolean',
            'hosting_warranty_months' => 'integer',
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

    public function ensureWarrantyToken(): string
    {
        if (empty($this->warranty_token)) {
            $this->warranty_token = Str::random(32);
            $this->save();
        }
        return $this->warranty_token;
    }

    public function getWarrantySummaryAttribute(): array
    {
        $today = Carbon::today();
        $baseStart = $this->warranty_start_date ? Carbon::parse($this->warranty_start_date)->startOfDay() : null;
        $baseEnd = $this->warranty_end_date ? Carbon::parse($this->warranty_end_date)->startOfDay() : null;

        $baseConfigured = $baseStart !== null || $baseEnd !== null;
        $baseActive = false;
        $baseScheduled = false;
        $baseExpired = false;
        $baseDaysLeft = null;

        if ($baseConfigured) {
            $baseScheduled = $baseStart !== null && $today->lt($baseStart);
            $baseExpired = $baseEnd !== null && $today->gt($baseEnd);
            $afterStart = !$baseStart || $today->gte($baseStart);
            $beforeEnd = !$baseEnd || $today->lte($baseEnd);
            $baseActive = $afterStart && $beforeEnd;
            if ($baseEnd) {
                $baseDaysLeft = $baseScheduled && $baseStart
                    ? (int) $baseStart->diffInDays($baseEnd, false) + 1
                    : (int) $today->diffInDays($baseEnd, false);
            }
        }

        $hostingEnabled = (bool) $this->hosting_warranty_enabled;
        $hostingMonths = max(1, (int) ($this->hosting_warranty_months ?: 6));
        $activeHosting = null;

        if ($this->client_id) {
            $activeHosting = HostingSubscription::where('client_id', $this->client_id)
                ->whereIn('status', ['active', 'expiring_soon'])
                ->orderByDesc('renewal_date')
                ->first();
        }

        $hostingStart = null;
        $hostingEnd = null;
        $hostingStatus = 'disabled';
        $hostingDaysLeft = null;

        if ($hostingEnabled) {
            $hostingStart = $baseEnd
                ? $baseEnd->copy()->addDay()
                : ($baseStart ? $baseStart->copy() : ($activeHosting?->created_at ? Carbon::parse($activeHosting->created_at)->startOfDay() : null));

            if ($hostingStart) {
                $hostingEnd = $hostingStart->copy()->addMonthsNoOverflow($hostingMonths)->subDay();
            }

            if ($activeHosting) {
                if ($hostingEnd && $today->gt($hostingEnd)) {
                    $hostingStatus = 'term_completed';
                    $hostingDaysLeft = 0;
                } elseif ($hostingStart && $today->lt($hostingStart)) {
                    $hostingStatus = 'scheduled';
                    $hostingDaysLeft = $hostingEnd ? ((int) $hostingStart->diffInDays($hostingEnd, false) + 1) : null;
                } else {
                    $hostingStatus = 'active';
                    $hostingDaysLeft = $hostingEnd ? (int) $today->diffInDays($hostingEnd, false) : null;
                }
            } else {
                $hostingStatus = 'requires_hosting';
            }
        }

        $isCovered = $baseActive || $hostingStatus === 'active';
        $effectiveEnd = null;
        if ($hostingStatus === 'active' && $hostingEnd) {
            $effectiveEnd = $hostingEnd;
        } elseif ($hostingStatus === 'scheduled' && $hostingEnd) {
            $effectiveEnd = $hostingEnd;
        } elseif ($baseEnd) {
            $effectiveEnd = $baseEnd;
        }

        $overallStatus = 'not_configured';
        if ($isCovered) {
            $overallStatus = 'active';
        } elseif ($baseScheduled || $hostingStatus === 'scheduled') {
            $overallStatus = 'scheduled';
        } elseif ($hostingEnabled && $hostingStatus === 'requires_hosting' && !$baseExpired) {
            $overallStatus = 'hosting_required';
        } elseif ($baseConfigured || $hostingEnabled) {
            $overallStatus = 'expired';
        }

        return [
            'configured' => $baseConfigured || $hostingEnabled || !empty($this->warranty_terms),
            'overall_status' => $overallStatus,
            'is_covered' => $isCovered,
            'base_start_date' => $baseStart?->format('Y-m-d'),
            'base_end_date' => $baseEnd?->format('Y-m-d'),
            'base_active' => $baseActive,
            'base_days_left' => $baseDaysLeft,
            'hosting_warranty_enabled' => $hostingEnabled,
            'hosting_warranty_months' => $hostingMonths,
            'hosting_has_active_plan' => $activeHosting !== null,
            'hosting_plan_name' => $activeHosting?->service_name,
            'hosting_domain' => $activeHosting?->domain_name,
            'hosting_renewal_date' => $activeHosting?->renewal_date?->format('Y-m-d'),
            'hosting_start_date' => $hostingStart?->format('Y-m-d'),
            'hosting_end_date' => $hostingEnd?->format('Y-m-d'),
            'hosting_status' => $hostingStatus,
            'hosting_days_left' => $hostingDaysLeft,
            'effective_end_date' => $effectiveEnd?->format('Y-m-d'),
            'warranty_token' => $this->warranty_token,
        ];
    }
}
