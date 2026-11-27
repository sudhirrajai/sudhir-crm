<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Document;
use App\Models\CrmFile;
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
        ]);

        if (empty($validated['milestones'])) {
            $validated['milestones'] = [
                ['id' => 'm1', 'title' => 'Discovery & Scope', 'target_date' => $validated['start_date'] ?? date('Y-m-d'), 'status' => 'reached'],
                ['id' => 'm2', 'title' => 'Architecture & Design', 'target_date' => date('Y-m-d', strtotime('+7 days')), 'status' => 'reached'],
                ['id' => 'm3', 'title' => 'Core Build & Features', 'target_date' => date('Y-m-d', strtotime('+20 days')), 'status' => 'in_progress'],
                ['id' => 'm4', 'title' => 'Final QA & Deployment', 'target_date' => $validated['deadline'] ?? date('Y-m-d', strtotime('+30 days')), 'status' => 'pending'],
            ];
        }

        if (empty($validated['tasks'])) {
            $validated['tasks'] = [
                ['id' => 't1', 'title' => 'Project kickoff & requirement gathering', 'category' => 'Specs', 'priority' => 'high', 'completed' => true, 'assignee' => 'Lead'],
                ['id' => 't2', 'title' => 'Architecture & database schema design', 'category' => 'Backend', 'priority' => 'high', 'completed' => true, 'assignee' => 'Backend'],
                ['id' => 't3', 'title' => 'Implementation of core functional modules', 'category' => 'Frontend & API', 'priority' => 'high', 'completed' => false, 'assignee' => 'Full-Stack'],
                ['id' => 't4', 'title' => 'Client UAT, documentation and handover', 'category' => 'QA', 'priority' => 'medium', 'completed' => false, 'assignee' => 'Client'],
            ];
        }

        $project = Project::create($validated);
        $project->load('client:id,name,company_name,currency_code');
        return response()->json($project, 201);
    }

    public function show(Project $project): JsonResponse
    {
        $project->load(['client', 'invoices.items']);

        // Default milestones if empty
        if (empty($project->milestones)) {
            $project->milestones = [
                ['id' => 'm1', 'title' => 'Discovery & Requirements', 'target_date' => $project->start_date?->format('Y-m-d') ?? '2026-11-15', 'status' => 'reached'],
                ['id' => 'm2', 'title' => 'Architecture & Prototype', 'target_date' => '2026-11-20', 'status' => 'reached'],
                ['id' => 'm3', 'title' => 'Core Development & Beta', 'target_date' => '2026-12-05', 'status' => $project->progress >= 70 ? 'reached' : 'in_progress'],
                ['id' => 'm4', 'title' => 'Final QA & Production Delivery', 'target_date' => $project->deadline?->format('Y-m-d') ?? '2026-12-25', 'status' => $project->progress >= 100 ? 'reached' : 'pending'],
            ];
        }

        // Default tasks if empty
        if (empty($project->tasks)) {
            $project->tasks = [
                ['id' => 't1', 'title' => 'Requirement gathering & initial specification', 'category' => 'Specs', 'priority' => 'high', 'completed' => true, 'assignee' => 'Lead'],
                ['id' => 't2', 'title' => 'Database schema modeling & migrations', 'category' => 'Backend', 'priority' => 'high', 'completed' => true, 'assignee' => 'Backend'],
                ['id' => 't3', 'title' => 'Build reactive UI screens and state flows', 'category' => 'Frontend', 'priority' => 'high', 'completed' => ($project->progress ?? 0) >= 50, 'assignee' => 'Frontend'],
                ['id' => 't4', 'title' => 'Integrate billing, currency and reports', 'category' => 'Full-Stack', 'priority' => 'medium', 'completed' => false, 'assignee' => 'Engineer'],
                ['id' => 't5', 'title' => 'Client validation, acceptance testing & sign-off', 'category' => 'QA', 'priority' => 'low', 'completed' => ($project->progress ?? 0) >= 100, 'assignee' => 'Client'],
            ];
        }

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

        // Find linked files
        $files = CrmFile::where('project_id', $project->id)
            ->orWhere(function ($q) use ($project) {
                if ($project->client_id) {
                    $q->where('client_id', $project->client_id)->whereNull('project_id');
                }
            })
            ->select('id', 'name', 'original_name', 'file_size', 'file_type', 'file_path', 'created_at', 'project_id', 'client_id')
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
        ]);

        // Auto-recalculate progress if tasks are sent
        if (isset($validated['tasks']) && is_array($validated['tasks']) && count($validated['tasks']) > 0) {
            $completedTasks = count(array_filter($validated['tasks'], fn($t) => !empty($t['completed'])));
            $validated['progress'] = (int) round(($completedTasks / count($validated['tasks'])) * 100);
            if ($validated['progress'] === 100) {
                $validated['status'] = 'completed';
            }
        }

        $project->update($validated);
        $project->load('client:id,name,company_name,currency_code');
        return response()->json($project);
    }

    public function destroy(Project $project): JsonResponse
    {
        $project->delete();
        return response()->json(['message' => 'Project deleted successfully']);
    }
}
