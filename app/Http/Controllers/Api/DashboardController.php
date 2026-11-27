<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Currency;
use App\Models\Deal;
use App\Models\Invoice;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        // 0. Base Currency & Currency rates map
        $baseCurrency = Currency::where('is_default', true)->first() ?: Currency::first();
        $currencies = Currency::all()->keyBy('code');

        // 1. Projects metrics
        $ongoingProjects = Project::whereIn('status', ['in_progress', 'review'])->count();
        $completedProjects = Project::where('status', 'completed')->count();
        $upcomingProjects = Project::whereIn('status', ['not_started', 'on_hold'])->count();

        // 2. Real Multi-Currency Revenue & Outstanding from Invoices
        $paidInvoices = Invoice::where('status', 'paid')->get();
        $pendingInvoices = Invoice::whereIn('status', ['sent', 'overdue'])->get();

        $revenueByCurrency = Invoice::where('status', 'paid')
            ->select('currency_code', 'currency_symbol', DB::raw('SUM(total) as total_amount'))
            ->groupBy('currency_code', 'currency_symbol')
            ->get()
            ->map(function ($row) use ($currencies, $baseCurrency) {
                $curr = $currencies->get($row->currency_code);
                $rate = $curr ? (float)$curr->exchange_rate : 1.0;
                $row->base_amount = round($row->total_amount * $rate, 2);
                $row->base_currency = $baseCurrency->code;
                $row->base_symbol = $baseCurrency->symbol;
                return $row;
            });

        $outstandingByCurrency = Invoice::whereIn('status', ['sent', 'overdue'])
            ->select('currency_code', 'currency_symbol', DB::raw('SUM(total) as total_amount'))
            ->groupBy('currency_code', 'currency_symbol')
            ->get()
            ->map(function ($row) use ($currencies, $baseCurrency) {
                $curr = $currencies->get($row->currency_code);
                $rate = $curr ? (float)$curr->exchange_rate : 1.0;
                $row->base_amount = round($row->total_amount * $rate, 2);
                $row->base_currency = $baseCurrency->code;
                $row->base_symbol = $baseCurrency->symbol;
                return $row;
            });

        $totalRevenueBase = $paidInvoices->sum(function ($inv) use ($currencies) {
            $curr = $currencies->get($inv->currency_code);
            $rate = $curr ? (float)$curr->exchange_rate : 1.0;
            return (float)$inv->total * $rate;
        });

        $totalOutstandingBase = $pendingInvoices->sum(function ($inv) use ($currencies) {
            $curr = $currencies->get($inv->currency_code);
            $rate = $curr ? (float)$curr->exchange_rate : 1.0;
            return (float)$inv->total * $rate;
        });

        // 3. Pipeline Deals by Stage
        $dealsByStage = Deal::select('stage', DB::raw('COUNT(*) as count'), DB::raw('SUM(value) as total_value'))
            ->groupBy('stage')
            ->get();

        // 4. Current Tasks / Deliverables from actual Projects
        $projects = Project::with('client:id,name,company_name,currency_code')
            ->orderBy('deadline', 'asc')
            ->limit(10)
            ->get();

        $currentTasks = $projects->map(function ($proj) {
            $priority = 'Medium';
            if ($proj->progress < 30) {
                $priority = 'High';
            } elseif ($proj->progress >= 100 || $proj->status === 'completed') {
                $priority = 'Completed';
            } elseif ($proj->status === 'in_progress') {
                $priority = 'In Progress';
            }

            return [
                'id' => (string)$proj->id,
                'name' => $proj->name . ($proj->client ? ' (' . ($proj->client->company_name ?: $proj->client->name) . ')' : ''),
                'dueDate' => $proj->deadline ? $proj->deadline->toIso8601String() : null,
                'priority' => $priority,
                'checked' => $proj->status === 'completed' || $proj->progress >= 100,
            ];
        })->values()->all();

        // 5. Schedule Gantt Chart tasks from actual Projects
        $schedule = $projects->filter(function ($proj) {
            return $proj->start_date && $proj->deadline;
        })->map(function ($proj, $idx) {
            return [
                'id' => 'proj-' . $proj->id,
                'name' => $proj->name,
                'start' => $proj->start_date->toDateString(),
                'end' => $proj->deadline->toDateString(),
                'progress' => (int)$proj->progress,
                'type' => 'project',
                'hideChildren' => false,
                'displayOrder' => $idx + 1,
                'barVariant' => $proj->billing_type === 'hourly' ? 'overallDevelopment' : 'overallDesign',
            ];
        })->values()->all();

        // 6. Task Overview (Dynamic stats)
        $totalProjects = Project::count();
        $taskOverview = [
            'weekly' => [
                'onGoing' => $ongoingProjects,
                'finished' => $completedProjects,
                'total' => $totalProjects,
                'series' => [
                    [
                        'name' => 'Ongoing',
                        'data' => [$ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects],
                    ],
                    [
                        'name' => 'Finished',
                        'data' => [$completedProjects, $completedProjects, $completedProjects, $completedProjects, $completedProjects, $completedProjects, $completedProjects],
                    ],
                ],
                'range' => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            ],
            'daily' => [
                'onGoing' => $ongoingProjects,
                'finished' => $completedProjects,
                'total' => $totalProjects,
                'series' => [
                    [
                        'name' => 'Ongoing',
                        'data' => [$ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects, $ongoingProjects],
                    ],
                    [
                        'name' => 'Finished',
                        'data' => [$completedProjects, $completedProjects, $completedProjects, $completedProjects, $completedProjects],
                    ],
                ],
                'range' => ['09:00', '12:00', '15:00', '18:00', '21:00'],
            ],
        ];

        // 7. Recent Activity dynamically built from latest Invoices and Projects
        $recentInvoices = Invoice::with('client:id,name,company_name,currency_code')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $recentActivity = [];
        foreach ($recentInvoices as $inv) {
            $recentActivity[] = [
                'type' => $inv->status === 'paid' ? 'UPDATE-TICKET' : 'ADD-FILES-TO-TICKET',
                'dateTime' => $inv->created_at->timestamp,
                'ticket' => $inv->invoice_number,
                'status' => $inv->status === 'paid' ? 0 : 1,
                'userName' => ($inv->client?->name ?: 'Client') . ' (' . ($inv->client?->company_name ?: 'Company') . ')',
                'comment' => "Invoice {$inv->invoice_number} ({$inv->currency_symbol}{$inv->total} {$inv->currency_code}) - Status: {$inv->status}",
            ];
        }

        // Recent Projects
        $recentProjects = Project::with('client:id,name,company_name,currency_code')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $clientCurrencies = Client::select('currency_code', DB::raw('COUNT(*) as client_count'))
            ->groupBy('currency_code')
            ->get();

        return response()->json([
            'base_currency' => $baseCurrency,
            'total_revenue_base' => round($totalRevenueBase, 2),
            'total_outstanding_base' => round($totalOutstandingBase, 2),
            'projectOverview' => [
                'ongoingProject' => $ongoingProjects,
                'projectCompleted' => $completedProjects,
                'upcomingProject' => $upcomingProjects,
            ],
            'taskOverview' => $taskOverview,
            'currentTasks' => $currentTasks,
            'schedule' => $schedule,
            'recentActivity' => $recentActivity,
            'revenue_by_currency' => $revenueByCurrency,
            'outstanding_by_currency' => $outstandingByCurrency,
            'deals_by_stage' => $dealsByStage,
            'client_currencies' => $clientCurrencies,
            'recent_invoices' => $recentInvoices,
            'recent_projects' => $recentProjects,
            'metrics' => [
                'total_clients' => Client::count(),
                'active_projects' => $ongoingProjects,
                'completed_projects' => $completedProjects,
                'total_invoices_count' => Invoice::count(),
                'pending_invoices_count' => Invoice::whereIn('status', ['sent', 'overdue'])->count(),
            ],
        ]);
    }
}
