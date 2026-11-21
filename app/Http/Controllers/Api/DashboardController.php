<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Deal;
use App\Models\Invoice;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        // 1. Projects overview
        $ongoingProjects = Project::whereIn('status', ['in_progress', 'review'])->count();
        $completedProjects = Project::where('status', 'completed')->count();
        $upcomingProjects = Project::whereIn('status', ['not_started', 'on_hold'])->count();

        // 2. Multi-currency Revenue & Outstanding
        $revenueByCurrency = Invoice::where('status', 'paid')
            ->select('currency_code', 'currency_symbol', DB::raw('SUM(total) as total_amount'))
            ->groupBy('currency_code', 'currency_symbol')
            ->get();

        $outstandingByCurrency = Invoice::whereIn('status', ['sent', 'overdue'])
            ->select('currency_code', 'currency_symbol', DB::raw('SUM(total) as total_amount'))
            ->groupBy('currency_code', 'currency_symbol')
            ->get();

        // 3. Pipeline deals by stage
        $dealsByStage = Deal::select('stage', DB::raw('COUNT(*) as count'), DB::raw('SUM(value) as total_value'))
            ->groupBy('stage')
            ->get();

        // 4. Current Tasks for Freelancer
        $currentTasks = [
            [
                'id' => 'task-1',
                'name' => 'Complete Auth0 & OAuth2 Integration for Acme Global',
                'dueDate' => now()->addDays(2)->toIso8601String(),
                'priority' => 'High',
                'checked' => false,
            ],
            [
                'id' => 'task-2',
                'name' => 'Publish Tailwind CSS React 19 Design System to NPM',
                'dueDate' => now()->addDays(4)->toIso8601String(),
                'priority' => 'In Progress',
                'checked' => false,
            ],
            [
                'id' => 'task-3',
                'name' => 'Run SOC2 Security Compliance Audit for Sterling FinTech',
                'dueDate' => now()->addDays(6)->toIso8601String(),
                'priority' => 'Medium',
                'checked' => true,
            ],
            [
                'id' => 'task-4',
                'name' => 'Deliver GST Compliant Invoice to Bharat Cloud Labs',
                'dueDate' => now()->subDay()->toIso8601String(),
                'priority' => 'Completed',
                'checked' => true,
            ],
            [
                'id' => 'task-5',
                'name' => 'Draft Interactive Video CMS Architecture proposal for Toronto Media',
                'dueDate' => now()->addDays(10)->toIso8601String(),
                'priority' => 'Pending',
                'checked' => false,
            ],
        ];

        // 5. Schedule Gantt Chart tasks
        $now = now();
        $schedule = [
            [
                'id' => 'proj-gantt-1',
                'name' => 'SaaS Platform Redesign (Acme)',
                'start' => $now->copy()->startOfMonth()->toDateString(),
                'end' => $now->copy()->addDays(25)->toDateString(),
                'progress' => 65,
                'type' => 'project',
                'hideChildren' => false,
                'displayOrder' => 1,
                'barVariant' => 'overallDesign',
            ],
            [
                'id' => 'task-gantt-1-1',
                'name' => 'Wireframes & UI Kit',
                'start' => $now->copy()->startOfMonth()->toDateString(),
                'end' => $now->copy()->startOfMonth()->addDays(8)->toDateString(),
                'progress' => 100,
                'type' => 'task',
                'project' => 'proj-gantt-1',
                'displayOrder' => 2,
                'barVariant' => 'design',
            ],
            [
                'id' => 'task-gantt-1-2',
                'name' => 'React 19 Frontend Components',
                'start' => $now->copy()->startOfMonth()->addDays(9)->toDateString(),
                'end' => $now->copy()->addDays(20)->toDateString(),
                'progress' => 60,
                'type' => 'task',
                'project' => 'proj-gantt-1',
                'displayOrder' => 3,
                'barVariant' => 'development',
            ],
            [
                'id' => 'proj-gantt-2',
                'name' => 'Banking API Integration (Sterling UK)',
                'start' => $now->copy()->subDays(15)->toDateString(),
                'end' => $now->copy()->addDays(18)->toDateString(),
                'progress' => 90,
                'type' => 'project',
                'hideChildren' => false,
                'displayOrder' => 4,
                'barVariant' => 'overallDevelopment',
            ],
            [
                'id' => 'task-gantt-2-1',
                'name' => 'Open Banking Webhooks & Gateway',
                'start' => $now->copy()->subDays(10)->toDateString(),
                'end' => $now->copy()->addDays(15)->toDateString(),
                'progress' => 85,
                'type' => 'task',
                'project' => 'proj-gantt-2',
                'displayOrder' => 5,
                'barVariant' => 'development',
            ],
        ];

        // 6. Task Overview Chart Series (Weekly & Daily)
        $taskOverview = [
            'weekly' => [
                'onGoing' => 14,
                'finished' => 28,
                'total' => 42,
                'series' => [
                    [
                        'name' => 'Ongoing',
                        'data' => [4, 6, 8, 9, 11, 13, 14],
                    ],
                    [
                        'name' => 'Finished',
                        'data' => [3, 7, 12, 16, 20, 24, 28],
                    ],
                ],
                'range' => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            ],
            'daily' => [
                'onGoing' => 5,
                'finished' => 8,
                'total' => 13,
                'series' => [
                    [
                        'name' => 'Ongoing',
                        'data' => [2, 3, 4, 4, 5],
                    ],
                    [
                        'name' => 'Finished',
                        'data' => [1, 3, 5, 6, 8],
                    ],
                ],
                'range' => ['09:00', '12:00', '15:00', '18:00', '21:00'],
            ],
        ];

        // 7. Recent activity
        $recentActivity = [
            [
                'type' => 'UPDATE-TICKET',
                'dateTime' => now()->subHours(2)->timestamp,
                'ticket' => 'INV-2026-0004',
                'status' => 0,
                'userName' => 'Aarav Patel (Bharat Cloud Labs)',
                'userImg' => '/img/avatars/thumb-1.jpg',
            ],
            [
                'type' => 'COMMENT',
                'dateTime' => now()->subHours(5)->timestamp,
                'userName' => 'Sarah Jenkins (Acme Global)',
                'userImg' => '/img/avatars/thumb-2.jpg',
                'comment' => 'The Laravel 13 API endpoints and React UI demo look clean! Approved Milestone 1.',
            ],
            [
                'type' => 'ADD-TAGS-TO-TICKET',
                'dateTime' => now()->subHours(9)->timestamp,
                'userName' => 'Lukas Becker (Nordic Tech)',
                'tags' => ['Design System', 'EUR Invoice'],
            ],
            [
                'type' => 'ADD-FILES-TO-TICKET',
                'dateTime' => now()->subDay()->timestamp,
                'userName' => 'Oliver Wright (Sterling FinTech)',
                'files' => ['open-banking-spec.pdf'],
                'ticket' => 'PRJ-102',
            ],
        ];

        // Recent Invoices & Projects
        $recentInvoices = Invoice::with('client:id,name,company_name,currency_code')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $recentProjects = Project::with('client:id,name,company_name,currency_code')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $clientCurrencies = Client::select('currency_code', DB::raw('COUNT(*) as client_count'))
            ->groupBy('currency_code')
            ->get();

        return response()->json([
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
