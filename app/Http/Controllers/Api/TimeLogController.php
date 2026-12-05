<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectTimeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TimeLogController extends Controller
{
    public function index(Request $request, Project $project): JsonResponse
    {
        $query = $project->timeLogs()->with('invoice:id,invoice_number');

        if ($request->boolean('unbilled')) {
            $query->whereNull('invoice_id')
                ->where('is_billable', true)
                ->where('status', '!=', 'running')
                ->where('duration_seconds', '>', 0);
        }

        $logs = $query->get();

        $totalSeconds = $logs->sum('duration_seconds');
        $unbilledSeconds = $logs->whereNull('invoice_id')->where('is_billable', true)->sum('duration_seconds');

        return response()->json([
            'time_logs' => $logs,
            'total_seconds' => $totalSeconds,
            'unbilled_seconds' => $unbilledSeconds,
        ]);
    }

    public function store(Request $request, Project $project): JsonResponse
    {
        $mode = $request->input('mode', 'manual');

        $validated = $request->validate([
            'mode' => 'nullable|in:manual,timer',
            'task_description' => 'required|string|max:255',
            'log_date' => 'nullable|date',
            'duration_seconds' => 'nullable|integer|min:0',
            'hours' => 'nullable|numeric|min:0',
            'minutes' => 'nullable|numeric|min:0',
            'is_billable' => 'nullable|boolean',
        ]);

        $logDate = $validated['log_date'] ?? now()->toDateString();
        $isBillable = $request->has('is_billable') ? (bool) $validated['is_billable'] : true;

        if ($mode === 'timer') {
            // Pause any currently running timer on this project before starting a new one
            $runningLogs = $project->timeLogs()->where('status', 'running')->get();
            foreach ($runningLogs as $running) {
                $this->pauseLog($running);
            }

            $log = ProjectTimeLog::create([
                'project_id' => $project->id,
                'task_description' => $validated['task_description'],
                'log_date' => $logDate,
                'duration_seconds' => 0,
                'status' => 'running',
                'started_at' => now(),
                'is_billable' => $isBillable,
            ]);

            $log->load('invoice:id,invoice_number');
            return response()->json($log, 201);
        }

        // Manual log
        $seconds = $this->resolveDurationSeconds($validated);
        if ($seconds <= 0) {
            return response()->json(['message' => 'Duration must be greater than 0.'], 422);
        }

        $log = ProjectTimeLog::create([
            'project_id' => $project->id,
            'task_description' => $validated['task_description'],
            'log_date' => $logDate,
            'duration_seconds' => $seconds,
            'status' => 'completed',
            'started_at' => null,
            'is_billable' => $isBillable,
        ]);

        $this->adjustProjectHours($project, $seconds / 3600);
        $log->load('invoice:id,invoice_number');

        return response()->json($log, 201);
    }

    public function update(Request $request, ProjectTimeLog $timeLog): JsonResponse
    {
        $validated = $request->validate([
            'task_description' => 'sometimes|required|string|max:255',
            'log_date' => 'sometimes|required|date',
            'duration_seconds' => 'nullable|integer|min:0',
            'hours' => 'nullable|numeric|min:0',
            'minutes' => 'nullable|numeric|min:0',
            'is_billable' => 'nullable|boolean',
        ]);

        $oldSeconds = $timeLog->duration_seconds;
        $newSeconds = $oldSeconds;

        if ($request->has('duration_seconds') || $request->has('hours') || $request->has('minutes')) {
            $newSeconds = $this->resolveDurationSeconds($validated);
            if ($newSeconds <= 0 && $timeLog->status !== 'running') {
                return response()->json(['message' => 'Duration must be greater than 0.'], 422);
            }
        }

        $timeLog->update([
            'task_description' => $validated['task_description'] ?? $timeLog->task_description,
            'log_date' => $validated['log_date'] ?? $timeLog->log_date,
            'duration_seconds' => $newSeconds,
            'is_billable' => $request->has('is_billable') ? (bool) $validated['is_billable'] : $timeLog->is_billable,
        ]);

        $deltaHours = ($newSeconds - $oldSeconds) / 3600;
        if (abs($deltaHours) > 0.0001) {
            $this->adjustProjectHours($timeLog->project, $deltaHours);
        }

        $timeLog->load('invoice:id,invoice_number');
        return response()->json($timeLog);
    }

    public function pause(ProjectTimeLog $timeLog): JsonResponse
    {
        $this->pauseLog($timeLog);
        $timeLog->load('invoice:id,invoice_number');
        return response()->json($timeLog);
    }

    public function resume(ProjectTimeLog $timeLog): JsonResponse
    {
        // Pause any other running timer on the same project
        $otherRunning = ProjectTimeLog::where('project_id', $timeLog->project_id)
            ->where('id', '!=', $timeLog->id)
            ->where('status', 'running')
            ->get();

        foreach ($otherRunning as $running) {
            $this->pauseLog($running);
        }

        $timeLog->update([
            'status' => 'running',
            'started_at' => now(),
        ]);

        $timeLog->load('invoice:id,invoice_number');
        return response()->json($timeLog);
    }

    public function stop(ProjectTimeLog $timeLog): JsonResponse
    {
        if ($timeLog->status === 'running' && $timeLog->started_at) {
            $elapsed = max(0, now()->timestamp - $timeLog->started_at->timestamp);
            $timeLog->update([
                'duration_seconds' => $timeLog->duration_seconds + $elapsed,
                'status' => 'completed',
                'started_at' => null,
            ]);
            if ($elapsed > 0) {
                $this->adjustProjectHours($timeLog->project, $elapsed / 3600);
            }
        } else {
            $timeLog->update([
                'status' => 'completed',
                'started_at' => null,
            ]);
        }

        $timeLog->load('invoice:id,invoice_number');
        return response()->json($timeLog);
    }

    public function destroy(ProjectTimeLog $timeLog): JsonResponse
    {
        $totalSeconds = $timeLog->duration_seconds;
        if ($timeLog->status === 'running' && $timeLog->started_at) {
            $totalSeconds += max(0, now()->timestamp - $timeLog->started_at->timestamp);
        }

        // Only subtract what was already persisted into total_hours_logged (duration_seconds)
        if ($timeLog->duration_seconds > 0) {
            $this->adjustProjectHours($timeLog->project, -($timeLog->duration_seconds / 3600));
        }

        $timeLog->delete();
        return response()->json(['message' => 'Time log deleted']);
    }

    private function pauseLog(ProjectTimeLog $timeLog): void
    {
        if ($timeLog->status !== 'running' || !$timeLog->started_at) {
            return;
        }

        $elapsed = max(0, now()->timestamp - $timeLog->started_at->timestamp);
        $timeLog->update([
            'duration_seconds' => $timeLog->duration_seconds + $elapsed,
            'status' => 'paused',
            'started_at' => null,
        ]);

        if ($elapsed > 0) {
            $this->adjustProjectHours($timeLog->project, $elapsed / 3600);
        }
    }

    private function resolveDurationSeconds(array $validated): int
    {
        if (isset($validated['duration_seconds']) && $validated['duration_seconds'] !== null) {
            return (int) $validated['duration_seconds'];
        }

        $hours = (float) ($validated['hours'] ?? 0);
        $minutes = (float) ($validated['minutes'] ?? 0);
        return (int) round(($hours * 3600) + ($minutes * 60));
    }

    private function adjustProjectHours(?Project $project, float $deltaHours): void
    {
        if (!$project) {
            return;
        }

        $current = (float) $project->total_hours_logged;
        $next = max(0, round($current + $deltaHours, 2));
        $project->update(['total_hours_logged' => $next]);
    }
}
