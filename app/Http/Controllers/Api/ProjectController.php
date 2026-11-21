<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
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
        ]);

        $project = Project::create($validated);
        $project->load('client:id,name,company_name,currency_code');
        return response()->json($project, 201);
    }

    public function show(Project $project): JsonResponse
    {
        $project->load(['client', 'invoices.items']);
        return response()->json($project);
    }

    public function update(Request $request, Project $project): JsonResponse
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
        ]);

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
