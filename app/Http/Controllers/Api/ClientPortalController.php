<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\CrmFile;
use App\Models\CrmSetting;
use App\Models\Document;
use App\Models\Invoice;
use App\Models\Project;
use App\Models\User;
use App\Services\TrackerService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ClientPortalController extends Controller
{
    public function branding(): JsonResponse
    {
        return response()->json([
            'studio' => CrmSetting::get('profile_settings', []),
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $client = Client::where('email', $request->email)->first();

        if (!$client || !$client->portal_enabled) {
            return response()->json([
                'message' => 'Client portal access is not enabled for this email.',
            ], 403);
        }

        if (!$client->portal_password) {
            return response()->json([
                'message' => 'Portal password has not been set for this account yet. Please set a password in Clients settings.',
            ], 403);
        }

        if (!Hash::check($request->password, $client->portal_password)) {
            return response()->json([
                'message' => 'Invalid email or password.',
            ], 401);
        }

        $plainToken = Str::random(64);
        $client->update([
            'portal_token' => hash('sha256', $plainToken),
            'portal_last_login_at' => now(),
        ]);

        return response()->json([
            'token' => $plainToken,
            'client' => $client,
            'studio' => CrmSetting::get('profile_settings', []),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $client = $this->resolveClient($request);
        if ($client) {
            $client->update(['portal_token' => null]);
        }

        return response()->json(['message' => 'Logged out']);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $projects = Project::where('client_id', $client->id)
            ->with(['timeLogs:id,project_id,invoice_id,task_description,log_date,duration_seconds,status,is_billable'])
            ->orderBy('updated_at', 'desc')
            ->get()
            ->map(function ($proj) use ($client) {
                $proj->tasks = $this->filterClientTasks($proj->tasks ?? [], $client->id);
                return $proj;
            });

        $invoices = Invoice::where('client_id', $client->id)
            ->with(['items', 'project:id,name'])
            ->orderBy('issue_date', 'desc')
            ->orderBy('id', 'desc')
            ->get();

        // Ensure every invoice has a share_token so client can open the public invoice view
        foreach ($invoices as $inv) {
            if (empty($inv->share_token)) {
                $inv->share_token = Str::random(32);
                $inv->save();
            }
        }

        $totalBilled = (float) $invoices->sum('total');
        $totalPaid = (float) $invoices->sum(function ($inv) {
            return $inv->status === 'paid' && (float) ($inv->amount_paid ?? 0) === 0.0
                ? (float) $inv->total
                : (float) ($inv->amount_paid ?? 0);
        });
        $totalOutstanding = (float) $invoices->whereIn('status', ['sent', 'partial', 'overdue'])->sum(function ($inv) {
            return max(0, (float) $inv->total - (float) ($inv->amount_paid ?? 0));
        });

        return response()->json([
            'client' => $client,
            'studio' => CrmSetting::get('profile_settings', []),
            'owner_name' => $this->getOwnerName(),
            'stats' => [
                'total_projects' => $projects->count(),
                'active_projects' => $projects->whereIn('status', ['in_progress', 'review'])->count(),
                'total_invoices' => $invoices->count(),
                'total_billed' => $totalBilled,
                'total_paid' => $totalPaid,
                'total_outstanding' => $totalOutstanding,
            ],
            'projects' => $projects,
            'invoices' => $invoices,
        ]);
    }

    public function showProject(Request $request, Project $project): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $project->load([
            'client:id,name,company_name,currency_code',
            'invoices.items',
            'timeLogs.invoice:id,invoice_number',
        ]);

        $project->milestones = $project->milestones ?? [];
        $project->tasks = $this->filterClientTasks($project->tasks ?? [], $client->id);

        if (
            empty($project->warranty_token) &&
            ($project->warranty_start_date || $project->warranty_end_date || $project->hosting_warranty_enabled || !empty($project->warranty_terms))
        ) {
            $project->ensureWarrantyToken();
        }

        foreach ($project->invoices as $inv) {
            if (empty($inv->share_token)) {
                $inv->share_token = Str::random(32);
                $inv->save();
            }
        }

        $documents = Document::where('project_id', $project->id)
            ->orWhere(function ($q) use ($project) {
                if ($project->client_id) {
                    $q->where('client_id', $project->client_id)->whereNull('project_id');
                }
            })
            ->select('id', 'title', 'doc_type', 'status', 'version', 'updated_at', 'project_id', 'client_id')
            ->orderBy('updated_at', 'desc')
            ->get();

        $files = CrmFile::where('project_id', $project->id)
            ->orWhereHas('folder', function ($q) use ($project) {
                $q->where('project_id', $project->id);
            })
            ->orWhere(function ($q) use ($project) {
                if ($project->client_id) {
                    $q->where('client_id', $project->client_id)->whereNull('project_id');
                }
            })
            ->select('id', 'name', 'original_name', 'file_size', 'file_type', 'file_path', 'created_at', 'project_id', 'client_id', 'folder_id')
            ->orderBy('created_at', 'desc')
            ->get();

        $data = $project->toArray();
        $data['documents'] = $documents;
        $data['files'] = $files;
        $data['owner_name'] = $this->getOwnerName();

        return response()->json($data);
    }

    public function storeProjectTask(Request $request, Project $project): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'description' => 'nullable|string',
            'category' => 'nullable|string|max:60',
            'priority' => 'nullable|in:low,medium,high',
            'status' => 'nullable|in:todo,in_progress,review,done',
            'due_date' => 'nullable|date',
        ]);

        $status = $validated['status'] ?? 'todo';
        $tasks = $project->tasks ?? [];
        $newTask = [
            'id' => 't_' . round(microtime(true) * 1000),
            'title' => trim($validated['title']),
            'description' => $validated['description'] ?? '',
            'category' => !empty($validated['category']) ? trim($validated['category']) : 'Client Request',
            'priority' => $validated['priority'] ?? 'medium',
            'status' => $status,
            'completed' => $status === 'done',
            'assignee' => $this->getOwnerName(),
            'due_date' => $validated['due_date'] ?? null,
            'created_by' => 'client',
            'created_by_client_id' => $client->id,
        ];

        $tasks[] = $newTask;
        $progress = $this->recalculateProgress($tasks);

        $project->update([
            'tasks' => $tasks,
            'progress' => $progress,
        ]);

        return response()->json([
            'task' => $newTask,
            'tasks' => $this->filterClientTasks($tasks, $client->id),
            'progress' => $progress,
        ], 201);
    }

    public function updateProjectTask(Request $request, Project $project, string $taskId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'description' => 'nullable|string',
            'category' => 'nullable|string|max:60',
            'priority' => 'nullable|in:low,medium,high',
            'status' => 'nullable|in:todo,in_progress,review,done',
            'due_date' => 'nullable|date',
        ]);

        $tasks = $project->tasks ?? [];
        $found = false;
        $updatedTask = null;

        foreach ($tasks as $idx => $t) {
            if ((string) ($t['id'] ?? '') === $taskId) {
                if (($t['created_by'] ?? null) !== 'client' || (int) ($t['created_by_client_id'] ?? 0) !== (int) $client->id) {
                    return response()->json(['message' => 'Forbidden'], 403);
                }
                $found = true;
                $nextStatus = $validated['status'] ?? ($t['status'] ?? (($t['completed'] ?? false) ? 'done' : 'todo'));
                $tasks[$idx] = array_merge($t, [
                    'title' => isset($validated['title']) ? trim($validated['title']) : ($t['title'] ?? ''),
                    'description' => array_key_exists('description', $validated) ? ($validated['description'] ?? '') : ($t['description'] ?? ''),
                    'category' => array_key_exists('category', $validated) ? (trim($validated['category'] ?? '') ?: 'Client Request') : ($t['category'] ?? 'Client Request'),
                    'priority' => $validated['priority'] ?? ($t['priority'] ?? 'medium'),
                    'status' => $nextStatus,
                    'completed' => $nextStatus === 'done',
                    'due_date' => array_key_exists('due_date', $validated) ? $validated['due_date'] : ($t['due_date'] ?? null),
                ]);
                $updatedTask = $tasks[$idx];
                break;
            }
        }

        if (!$found) {
            return response()->json(['message' => 'Task not found'], 404);
        }

        $progress = $this->recalculateProgress($tasks);
        $project->update([
            'tasks' => $tasks,
            'progress' => $progress,
        ]);

        return response()->json([
            'task' => $updatedTask,
            'tasks' => $this->filterClientTasks($tasks, $client->id),
            'progress' => $progress,
        ]);
    }

    public function deleteProjectTask(Request $request, Project $project, string $taskId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $tasks = $project->tasks ?? [];
        $found = false;
        $remaining = [];

        foreach ($tasks as $t) {
            if ((string) ($t['id'] ?? '') === $taskId) {
                if (($t['created_by'] ?? null) !== 'client' || (int) ($t['created_by_client_id'] ?? 0) !== (int) $client->id) {
                    return response()->json(['message' => 'Forbidden'], 403);
                }
                $found = true;
                continue;
            }
            $remaining[] = $t;
        }

        if (!$found) {
            return response()->json(['message' => 'Task not found'], 404);
        }

        $progress = $this->recalculateProgress($remaining);
        $project->update([
            'tasks' => $remaining,
            'progress' => $progress,
        ]);

        return response()->json([
            'tasks' => $this->filterClientTasks($remaining, $client->id),
            'progress' => $progress,
        ]);
    }

    private function filterClientTasks(array $tasks, int $clientId): array
    {
        return array_values(array_filter($tasks, function ($t) use ($clientId) {
            return ($t['created_by'] ?? null) === 'client'
                && (int) ($t['created_by_client_id'] ?? 0) === $clientId;
        }));
    }

    private function recalculateProgress(array $tasks): int
    {
        $total = count($tasks);
        if ($total === 0) {
            return 0;
        }
        $done = count(array_filter($tasks, fn ($t) => !empty($t['completed'])));
        return (int) round(($done / $total) * 100);
    }

    private function getOwnerName(): string
    {
        $user = User::first();
        if ($user && !empty($user->name)) {
            return $user->name;
        }
        return CrmSetting::get('profile_studio_name', 'SR Digital Labs') ?: 'SR Digital Labs';
    }

    public function downloadInvoicePdf(Request $request, Invoice $invoice)
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $invoice->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $invoice->load(['client', 'project', 'items']);
        $studio = CrmSetting::get('profile_settings', []);

        $pdf = Pdf::loadView('pdf.invoice', [
            'invoice' => $invoice,
            'studio' => $studio,
        ]);

        $filename = Str::slug($invoice->invoice_number ?: 'invoice-' . $invoice->id) . '.pdf';
        return $pdf->download($filename);
    }

    private function resolveClient(Request $request): ?Client
    {
        $token = $request->bearerToken() ?: $request->query('token');
        if (!$token) {
            return null;
        }

        $client = Client::where('portal_token', hash('sha256', $token))
            ->where('portal_enabled', true)
            ->first();

        return $client;
    }

    public function trackerBoard(Request $request, Project $project): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        try {
            $tracker = app(TrackerService::class);
            if (!$tracker->isConfigured()) {
                return response()->json(['configured' => false, 'boards' => [], 'issues' => [], 'members' => []]);
            }
            return response()->json($tracker->getProjectBoardData($project, $client));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function storeTrackerIssue(Request $request, Project $project): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'board_id' => 'nullable|string',
            'type' => 'nullable|string',
            'status' => 'nullable|string',
            'priority' => 'nullable|string',
            'assignee_id' => 'nullable|string',
            'labels' => 'nullable|array',
        ]);

        try {
            $issue = app(TrackerService::class)->createIssue($project, $validated, $client);
            return response()->json($issue, 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function updateTrackerIssue(Request $request, Project $project, string $issueId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'board_id' => 'nullable|string',
            'type' => 'nullable|string',
            'status' => 'nullable|string',
            'priority' => 'nullable|string',
            'assignee_id' => 'nullable|string',
            'labels' => 'nullable|array',
        ]);

        try {
            return response()->json(app(TrackerService::class)->updateIssue($project, $issueId, $validated, $client));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function destroyTrackerIssue(Request $request, Project $project, string $issueId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client || (int) $project->client_id !== (int) $client->id) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        try {
            return response()->json(app(TrackerService::class)->deleteIssue($project, $issueId, $client));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function trackerComments(Request $request, string $issueId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        try {
            return response()->json(app(TrackerService::class)->getComments($issueId));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function storeTrackerComment(Request $request, string $issueId): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'content' => 'required|string',
        ]);

        try {
            return response()->json(app(TrackerService::class)->addComment($issueId, $validated['content'], $client), 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function uploadTrackerAttachment(Request $request): JsonResponse
    {
        $client = $this->resolveClient($request);
        if (!$client) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $request->validate([
            'file' => 'required|file|max:51200',
        ]);

        try {
            return response()->json(app(TrackerService::class)->uploadAttachment($request->file('file')));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}
