<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Document;
use App\Models\CrmFile;
use App\Models\CrmSetting;
use App\Services\TrackerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Project::with('client:id,name,company_name,currency_code');

        if ($request->has('client_id')) {
            $query->where('client_id', $request->client_id);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $projects = $query->orderBy('created_at', 'desc')->get();
        return response()->json($projects);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'billing_type' => 'required|in:fixed,hourly',
            'rate' => 'numeric|min:0',
            'currency_code' => 'required|string|max:10',
            'budget' => 'numeric|min:0',
            'total_hours_logged' => 'nullable|numeric|min:0',
            'status' => 'required|in:not_started,in_progress,review,completed,on_hold',
            'start_date' => 'nullable|date',
            'deadline' => 'nullable|date',
            'progress' => 'integer|min:0|max:100',
            'tasks' => 'nullable|array',
            'milestones' => 'nullable|array',
            'warranty_start_date' => 'nullable|date',
            'warranty_end_date' => 'nullable|date',
            'hosting_warranty_enabled' => 'nullable|boolean',
            'hosting_warranty_months' => 'nullable|integer|min:1|max:120',
            'warranty_terms' => 'nullable|string',
        ]);

        $validated['milestones'] = $validated['milestones'] ?? [];
        $validated['tasks'] = $validated['tasks'] ?? [];

        $project = Project::create($validated);

        try {
            app(TrackerService::class)->syncProject($project);
        } catch (\Throwable $e) {
            // Non-blocking Tracker sync
        }

        $project->load('client:id,name,company_name,currency_code');
        return response()->json($project, 201);
    }

    public function show(Project $project): JsonResponse
    {
        $project->load(['client', 'invoices.items', 'timeLogs.invoice:id,invoice_number']);

        $project->milestones = $project->milestones ?? [];
        $project->tasks = $project->tasks ?? [];

        // Find linked documents
        $documents = Document::where('project_id', $project->id)
            ->orWhere(function ($q) use ($project) {
                if ($project->client_id) {
                    $q->where('client_id', $project->client_id)->whereNull('project_id');
                }
            })
            ->select('id', 'title', 'doc_type', 'status', 'version', 'updated_at', 'project_id', 'client_id')
            ->orderBy('updated_at', 'desc')
            ->get();

        // Find linked files (direct project_id, inside a project folder, or client-level unlinked)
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

        return response()->json($data);
    }

    public function update(Request $request, Project $project): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'sometimes|required|exists:clients,id',
            'name' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'billing_type' => 'sometimes|required|in:fixed,hourly',
            'rate' => 'nullable|numeric|min:0',
            'currency_code' => 'nullable|string|max:10',
            'budget' => 'nullable|numeric|min:0',
            'total_hours_logged' => 'nullable|numeric|min:0',
            'status' => 'sometimes|required|in:not_started,in_progress,review,completed,on_hold',
            'start_date' => 'nullable|date',
            'deadline' => 'nullable|date',
            'progress' => 'nullable|integer|min:0|max:100',
            'tasks' => 'nullable|array',
            'milestones' => 'nullable|array',
            'warranty_start_date' => 'nullable|date',
            'warranty_end_date' => 'nullable|date',
            'hosting_warranty_enabled' => 'nullable|boolean',
            'hosting_warranty_months' => 'nullable|integer|min:1|max:120',
            'warranty_terms' => 'nullable|string',
        ]);

        // Auto-recalculate progress if tasks are sent
        if (array_key_exists('tasks', $validated) && is_array($validated['tasks'])) {
            if (count($validated['tasks']) > 0) {
                $completedTasks = count(array_filter($validated['tasks'], fn($t) => !empty($t['completed'])));
                $validated['progress'] = (int) round(($completedTasks / count($validated['tasks'])) * 100);
                if ($validated['progress'] === 100) {
                    $validated['status'] = 'completed';
                }
            } else {
                $validated['progress'] = 0;
            }
        }

        $project->update($validated);

        if (
            empty($project->warranty_token) &&
            ($project->warranty_start_date || $project->warranty_end_date || $project->hosting_warranty_enabled || !empty($project->warranty_terms))
        ) {
            $project->ensureWarrantyToken();
        }

        try {
            app(TrackerService::class)->syncProject($project);
        } catch (\Throwable $e) {
            // Non-blocking Tracker sync
        }

        $project->load('client:id,name,company_name,currency_code');
        return response()->json($project);
    }

    public function destroy(Project $project): JsonResponse
    {
        $project->delete();
        return response()->json(['message' => 'Project deleted successfully']);
    }

    public function shareWarranty(Project $project): JsonResponse
    {
        $token = $project->ensureWarrantyToken();
        return response()->json([
            'warranty_token' => $token,
            'share_path' => '/warranty/' . $token,
        ]);
    }

    public function publicWarranty(string $token): JsonResponse
    {
        $project = Project::with('client:id,name,company_name,email')
            ->where('warranty_token', $token)
            ->firstOrFail();

        return response()->json([
            'project' => [
                'id' => $project->id,
                'name' => $project->name,
                'status' => $project->status,
                'start_date' => $project->start_date?->format('Y-m-d'),
                'deadline' => $project->deadline?->format('Y-m-d'),
                'warranty_terms' => $project->warranty_terms,
                'warranty_summary' => $project->warranty_summary,
                'client' => $project->client,
            ],
            'studio' => CrmSetting::get('profile_settings', []),
        ]);
    }
}
