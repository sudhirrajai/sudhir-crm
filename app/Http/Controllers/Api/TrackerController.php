<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Project;
use App\Services\TrackerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrackerController extends Controller
{
    public function __construct(private readonly TrackerService $tracker)
    {
    }

    public function getSettings(): JsonResponse
    {
        return response()->json($this->tracker->getSettings());
    }

    public function connect(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tracker_url' => 'required|url',
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        try {
            $settings = $this->tracker->connect(
                $validated['tracker_url'],
                $validated['email'],
                $validated['password']
            );
            return response()->json([
                'message' => 'Connected to Project Tracker successfully.',
                'settings' => $settings,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function syncAll(): JsonResponse
    {
        if (!$this->tracker->isConfigured()) {
            return response()->json(['message' => 'Connect Project Tracker first.'], 422);
        }

        $syncedClients = 0;
        $syncedProjects = 0;
        $syncedTasks = 0;
        $errors = [];

        foreach (Client::all() as $client) {
            try {
                if ($this->tracker->syncClient($client)) {
                    $syncedClients++;
                }
            } catch (\Throwable $e) {
                $errors[] = "Client {$client->name}: " . $e->getMessage();
            }
        }

        foreach (Project::with('client')->get() as $project) {
            try {
                if ($this->tracker->syncProject($project)) {
                    $syncedProjects++;
                    $syncedTasks += $this->tracker->syncProjectTasks($project);
                }
            } catch (\Throwable $e) {
                $errors[] = "Project {$project->name}: " . $e->getMessage();
            }
        }

        return response()->json([
            'message' => "Synced {$syncedClients} client(s), {$syncedProjects} project(s), and {$syncedTasks} task(s).",
            'synced_clients' => $syncedClients,
            'synced_projects' => $syncedProjects,
            'synced_tasks' => $syncedTasks,
            'errors' => $errors,
        ]);
    }

    public function projectBoard(Project $project): JsonResponse
    {
        try {
            return response()->json($this->tracker->getProjectBoardData($project));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function storeIssue(Request $request, Project $project): JsonResponse
    {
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
            $issue = $this->tracker->createIssue($project, $validated);
            return response()->json($issue, 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function updateIssue(Request $request, Project $project, string $issueId): JsonResponse
    {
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
            return response()->json($this->tracker->updateIssue($project, $issueId, $validated));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function destroyIssue(Project $project, string $issueId): JsonResponse
    {
        try {
            return response()->json($this->tracker->deleteIssue($project, $issueId));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function comments(string $issueId): JsonResponse
    {
        try {
            return response()->json($this->tracker->getComments($issueId));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function storeComment(Request $request, string $issueId): JsonResponse
    {
        $validated = $request->validate([
            'content' => 'required|string',
        ]);

        try {
            return response()->json($this->tracker->addComment($issueId, $validated['content']), 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function destroyComment(string $commentId): JsonResponse
    {
        try {
            return response()->json($this->tracker->deleteComment($commentId));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:51200',
        ]);

        try {
            return response()->json($this->tracker->uploadAttachment($request->file('file')));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }
}
