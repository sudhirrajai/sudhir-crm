<?php

namespace App\Services;

use App\Models\Client;
use App\Models\CrmSetting;
use App\Models\Project;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class TrackerService
{
    public function isConfigured(): bool
    {
        return !empty($this->getUrl()) && !empty($this->getToken()) && !empty($this->getWorkspaceId());
    }

    public function getUrl(): string
    {
        return rtrim((string) CrmSetting::get('tracker_url', 'https://tracker.vmcore.in'), '/');
    }

    public function getToken(): string
    {
        return (string) CrmSetting::get('tracker_token', '');
    }

    public function getWorkspaceId(): string
    {
        return (string) CrmSetting::get('tracker_workspace_id', '');
    }

    public function getOwnerId(): string
    {
        return (string) CrmSetting::get('tracker_owner_id', '');
    }

    public function getOwnerName(): string
    {
        return (string) CrmSetting::get('tracker_owner_name', '');
    }

    public function getSettings(): array
    {
        return [
            'tracker_url' => $this->getUrl(),
            'tracker_email' => (string) CrmSetting::get('tracker_email', ''),
            'tracker_workspace_id' => $this->getWorkspaceId(),
            'tracker_workspace_name' => (string) CrmSetting::get('tracker_workspace_name', ''),
            'tracker_owner_id' => $this->getOwnerId(),
            'tracker_owner_name' => $this->getOwnerName(),
            'connected' => $this->isConfigured(),
        ];
    }

    public function connect(string $url, string $email, string $password): array
    {
        $baseUrl = rtrim($url, '/');

        $loginRes = Http::timeout(20)
            ->withHeaders(['Accept' => 'application/json'])
            ->post("{$baseUrl}/api/auth/login", [
                'email' => $email,
                'password' => $password,
            ]);

        if (!$loginRes->successful()) {
            $msg = $loginRes->json('error.message') ?: $loginRes->json('message') ?: 'Login failed (HTTP ' . $loginRes->status() . ')';
            throw new \RuntimeException($msg);
        }

        $token = $loginRes->json('session.access_token')
            ?: $loginRes->json('token')
            ?: $loginRes->json('access_token');
        $user = $loginRes->json('user') ?: $loginRes->json('session.user') ?: [];

        if (empty($token)) {
            throw new \RuntimeException('Tracker login did not return an API token.');
        }

        $meRes = Http::timeout(15)
            ->withToken($token)
            ->withHeaders(['Accept' => 'application/json'])
            ->get("{$baseUrl}/api/auth/me");
        if ($meRes->successful() && is_array($meRes->json())) {
            $user = array_merge($user, $meRes->json());
        }

        $wsRes = Http::timeout(20)
            ->withToken($token)
            ->withHeaders(['Accept' => 'application/json'])
            ->post("{$baseUrl}/api/workspaces/ensure");

        if (!$wsRes->successful()) {
            throw new \RuntimeException('Connected, but failed to ensure workspace: ' . ($wsRes->json('message') ?: $wsRes->status()));
        }

        $workspace = $wsRes->json();

        CrmSetting::set('tracker_url', $baseUrl, 'tracker');
        CrmSetting::set('tracker_email', $email, 'tracker');
        CrmSetting::set('tracker_token', $token, 'tracker');
        CrmSetting::set('tracker_workspace_id', (string) ($workspace['id'] ?? ''), 'tracker');
        CrmSetting::set('tracker_workspace_name', (string) ($workspace['name'] ?? 'Workspace'), 'tracker');
        CrmSetting::set('tracker_owner_id', (string) ($user['id'] ?? ''), 'tracker');
        CrmSetting::set('tracker_owner_name', (string) ($user['name'] ?? $email), 'tracker');

        return $this->getSettings();
    }

    public function syncClient(Client $client): ?string
    {
        if (!$this->isConfigured() || empty($client->email)) {
            return null;
        }

        $wsId = $this->getWorkspaceId();
        $members = $this->request('get', "/api/workspaces/{$wsId}/members");

        foreach ($members as $m) {
            if (strtolower((string) ($m['email'] ?? '')) === strtolower($client->email)) {
                $userId = (string) ($m['user_id'] ?? '');
                if ($userId && $client->tracker_user_id !== $userId) {
                    $client->update(['tracker_user_id' => $userId]);
                }
                return $userId;
            }
        }

        try {
            $invited = $this->request('post', "/api/workspaces/{$wsId}/invite", [
                'email' => $client->email,
                'name' => $client->company_name ?: $client->name,
                'role' => 'client',
            ]);

            $userId = (string) (data_get($invited, 'member.user_id') ?: data_get($invited, 'user.id') ?: '');
            if (!$userId) {
                $refreshed = $this->request('get', "/api/workspaces/{$wsId}/members");
                foreach ($refreshed as $m) {
                    if (strtolower((string) ($m['email'] ?? '')) === strtolower($client->email)) {
                        $userId = (string) ($m['user_id'] ?? '');
                        break;
                    }
                }
            }

            if ($userId) {
                $client->update(['tracker_user_id' => $userId]);
            }
            return $userId ?: null;
        } catch (\Throwable $e) {
            // Re-check members in case of race/already member
            $refreshed = $this->request('get', "/api/workspaces/{$wsId}/members");
            foreach ($refreshed as $m) {
                if (strtolower((string) ($m['email'] ?? '')) === strtolower($client->email)) {
                    $userId = (string) ($m['user_id'] ?? '');
                    if ($userId) {
                        $client->update(['tracker_user_id' => $userId]);
                    }
                    return $userId;
                }
            }
            throw $e;
        }
    }

    public function syncProject(Project $project): ?string
    {
        if (!$this->isConfigured()) {
            return null;
        }

        $project->loadMissing('client');
        $clientUserId = null;
        if ($project->client) {
            $clientUserId = $this->syncClient($project->client);
        }

        $wsId = $this->getWorkspaceId();
        $trackerProjectId = $project->tracker_project_id;

        if (!$trackerProjectId) {
            // Check if a project with the same name already exists in Tracker
            $existing = $this->request('get', '/api/projects', ['workspace_id' => $wsId]);
            foreach ($existing as $p) {
                if (strtolower(trim((string) ($p['name'] ?? ''))) === strtolower(trim($project->name))) {
                    $trackerProjectId = (string) $p['id'];
                    $project->update([
                        'tracker_project_id' => $trackerProjectId,
                        'tracker_key' => $p['key'] ?? null,
                    ]);
                    break;
                }
            }
        }

        if (!$trackerProjectId) {
            $key = $this->generateProjectKey($project->name, $project->id);
            $statusMap = [
                'not_started' => 'planning',
                'in_progress' => 'in_progress',
                'review' => 'review',
                'completed' => 'completed',
                'on_hold' => 'on_hold',
            ];

            $created = $this->request('post', '/api/projects', [
                'workspace_id' => $wsId,
                'name' => $project->name,
                'key' => $key,
                'description' => $project->description ?: ('Managed via SR Digital Labs CRM (' . ($project->client?->company_name ?: $project->client?->name ?: 'Client') . ')'),
                'status' => $statusMap[$project->status] ?? 'in_progress',
                'progress' => (int) ($project->progress ?? 0),
            ]);

            $trackerProjectId = (string) ($created['id'] ?? '');
            if ($trackerProjectId) {
                $project->update([
                    'tracker_project_id' => $trackerProjectId,
                    'tracker_key' => $created['key'] ?? $key,
                ]);
            }
        }

        if ($trackerProjectId && $clientUserId) {
            try {
                $this->request('post', "/api/projects/{$trackerProjectId}/members", [
                    'user_id' => $clientUserId,
                ]);
            } catch (\Throwable $e) {
                \Log::warning('Tracker member assign skipped: ' . $e->getMessage());
            }
        }

        return $trackerProjectId ?: null;
    }

    public function getProjectBoardData(Project $project, ?Client $scopeToClient = null): array
    {
        if (!$this->isConfigured()) {
            return [
                'connected' => false,
                'boards' => [],
                'issues' => [],
                'members' => [],
                'owner_id' => '',
                'owner_name' => $this->getOwnerName(),
            ];
        }

        $trackerProjectId = $this->syncProject($project);
        if (!$trackerProjectId) {
            throw new \RuntimeException('Unable to link project with Tracker.');
        }

        try {
            $this->syncProjectTasks($project);
        } catch (\Throwable $e) {
            \Log::warning('Legacy task sync skipped: ' . $e->getMessage());
        }

        $wsId = $this->getWorkspaceId();
        $boards = $this->request('get', "/api/projects/{$trackerProjectId}/boards");
        $issues = $this->request('get', '/api/issues', [
            'workspace_id' => $wsId,
            'project_id' => $trackerProjectId,
        ]);
        $wsMembers = $this->request('get', "/api/workspaces/{$wsId}/members");

        $members = array_values(array_map(function ($m) {
            return [
                'user_id' => (string) ($m['user_id'] ?? ''),
                'name' => (string) (data_get($m, 'profiles.display_name') ?: $m['email'] ?: 'Member'),
                'email' => (string) ($m['email'] ?? ''),
                'role' => (string) ($m['role'] ?? 'member'),
            ];
        }, is_array($wsMembers) ? $wsMembers : []));

        if ($scopeToClient) {
            $clientTag = 'client:' . $scopeToClient->id;
            $clientUserId = $scopeToClient->tracker_user_id;
            $issues = array_values(array_filter(is_array($issues) ? $issues : [], function ($issue) use ($clientTag, $clientUserId) {
                $labels = is_array($issue['labels'] ?? null) ? $issue['labels'] : [];
                if (in_array($clientTag, $labels, true)) {
                    return true;
                }
                if ($clientUserId && (string) ($issue['created_by'] ?? '') === (string) $clientUserId) {
                    return true;
                }
                return false;
            }));
        }

        return [
            'connected' => true,
            'tracker_url' => $this->getUrl(),
            'tracker_project_id' => $trackerProjectId,
            'tracker_key' => $project->tracker_key,
            'boards' => is_array($boards) ? $boards : [],
            'issues' => is_array($issues) ? $issues : [],
            'members' => $members,
            'owner_id' => $this->getOwnerId(),
            'owner_name' => $this->getOwnerName(),
        ];
    }

    public function createIssue(Project $project, array $payload, ?Client $asClient = null): array
    {
        $trackerProjectId = $this->syncProject($project);
        if (!$trackerProjectId) {
            throw new \RuntimeException('Project is not linked to Tracker.');
        }

        $labels = array_values(array_filter(is_array($payload['labels'] ?? null) ? $payload['labels'] : []));
        if ($asClient) {
            $clientTag = 'client:' . $asClient->id;
            if (!in_array($clientTag, $labels, true)) {
                $labels[] = $clientTag;
            }
            if (empty($payload['assignee_id']) && $this->getOwnerId()) {
                $payload['assignee_id'] = $this->getOwnerId();
            }
        }

        $body = [
            'project_id' => $trackerProjectId,
            'board_id' => $payload['board_id'] ?? null,
            'type' => $payload['type'] ?? 'task',
            'title' => $payload['title'],
            'description' => $payload['description'] ?? '',
            'status' => $payload['status'] ?? 'backlog',
            'priority' => $payload['priority'] ?? 'medium',
            'assignee_id' => !empty($payload['assignee_id']) ? $payload['assignee_id'] : null,
            'labels' => $labels,
        ];

        return $this->request('post', '/api/issues', $body);
    }

    public function syncProjectTasks(Project $project): int
    {
        if (!$this->isConfigured()) {
            return 0;
        }

        $tasks = $project->tasks ?? [];
        if (!is_array($tasks) || empty($tasks)) {
            return 0;
        }

        $needsSync = false;
        foreach ($tasks as $t) {
            if (empty($t['tracker_issue_id']) && !empty($t['title'])) {
                $needsSync = true;
                break;
            }
        }
        if (!$needsSync) {
            return 0;
        }

        $trackerProjectId = $this->syncProject($project);
        if (!$trackerProjectId) {
            return 0;
        }

        $boards = $this->request('get', "/api/projects/{$trackerProjectId}/boards");
        $boardsList = is_array($boards) ? $boards : [];

        $findBoardId = function (string $status) use ($boardsList): ?string {
            $needleMap = [
                'done' => ['done', 'complete'],
                'review' => ['review', 'testing'],
                'in_progress' => ['progress'],
                'todo' => ['backlog', 'plan', 'to do', 'todo'],
            ];
            $needles = $needleMap[$status] ?? ['backlog', 'plan'];
            foreach ($boardsList as $b) {
                $name = strtolower((string) ($b['name'] ?? ''));
                foreach ($needles as $n) {
                    if (str_contains($name, $n)) {
                        return (string) ($b['id'] ?? '');
                    }
                }
            }
            return isset($boardsList[0]['id']) ? (string) $boardsList[0]['id'] : null;
        };

        $syncedCount = 0;
        $changed = false;

        foreach ($tasks as $idx => $t) {
            if (!empty($t['tracker_issue_id']) || empty($t['title'])) {
                continue;
            }

            $status = (string) ($t['status'] ?? (!empty($t['completed']) ? 'done' : 'todo'));
            $boardId = $findBoardId($status);
            $trackerStatus = match ($status) {
                'done' => 'done',
                'review' => 'review',
                'in_progress' => 'in_progress',
                default => 'backlog',
            };

            $labels = [];
            if (!empty($t['category'])) {
                $labels[] = (string) $t['category'];
            }
            $isClientCreated = ($t['created_by'] ?? null) === 'client';
            $clientId = $t['created_by_client_id'] ?? $project->client_id;
            if ($isClientCreated && $clientId) {
                $labels[] = 'client:' . $clientId;
            }

            $created = $this->createIssue($project, [
                'title' => (string) $t['title'],
                'description' => (string) ($t['description'] ?? ''),
                'board_id' => $boardId,
                'status' => $trackerStatus,
                'priority' => (string) ($t['priority'] ?? 'medium'),
                'type' => 'task',
                'assignee_id' => $this->getOwnerId() ?: null,
                'labels' => array_values(array_unique($labels)),
            ]);

            if (!empty($created['id'])) {
                $tasks[$idx]['tracker_issue_id'] = (string) $created['id'];
                $changed = true;
                $syncedCount++;
            }
        }

        if ($changed) {
            $project->update(['tasks' => $tasks]);
        }

        return $syncedCount;
    }

    public function updateIssue(Project $project, string $issueId, array $payload, ?Client $asClient = null): array
    {
        if ($asClient) {
            $existing = $this->request('get', "/api/issues/{$issueId}");
            $this->assertClientOwnsIssue($existing, $asClient);
            // Preserve client tag
            if (isset($payload['labels']) && is_array($payload['labels'])) {
                $clientTag = 'client:' . $asClient->id;
                if (!in_array($clientTag, $payload['labels'], true)) {
                    $payload['labels'][] = $clientTag;
                }
            }
        }

        return $this->request('put', "/api/issues/{$issueId}", $payload);
    }

    public function deleteIssue(Project $project, string $issueId, ?Client $asClient = null): array
    {
        if ($asClient) {
            $existing = $this->request('get', "/api/issues/{$issueId}");
            $this->assertClientOwnsIssue($existing, $asClient);
        }

        return $this->request('delete', "/api/issues/{$issueId}");
    }

    public function getComments(string $issueId): array
    {
        return $this->request('get', "/api/issues/{$issueId}/comments");
    }

    public function addComment(string $issueId, string $content, ?Client $asClient = null): array
    {
        if ($asClient) {
            $existing = $this->request('get', "/api/issues/{$issueId}");
            $this->assertClientOwnsIssue($existing, $asClient);
            $clientLabel = $asClient->company_name ?: $asClient->name;
            $content = "<p><strong>[{$clientLabel}]</strong></p>" . $content;
        }

        return $this->request('post', '/api/issues/comments', [
            'issue_id' => $issueId,
            'content' => $content,
        ]);
    }

    public function deleteComment(string $commentId): array
    {
        return $this->request('delete', "/api/comments/{$commentId}");
    }

    public function uploadAttachment(UploadedFile $file): array
    {
        if (!$this->isConfigured()) {
            throw new \RuntimeException('Tracker integration is not configured.');
        }

        $baseUrl = $this->getUrl();
        $res = Http::timeout(60)
            ->withToken($this->getToken())
            ->withHeaders(['Accept' => 'application/json'])
            ->attach('file', fopen($file->getRealPath(), 'r'), $file->getClientOriginalName())
            ->post("{$baseUrl}/api/upload");

        if (!$res->successful()) {
            throw new \RuntimeException($res->json('message') ?: 'Upload failed (HTTP ' . $res->status() . ')');
        }

        $data = $res->json();
        $rawUrl = (string) ($data['url'] ?? '');
        if ($rawUrl && str_starts_with($rawUrl, '/')) {
            $data['url'] = $baseUrl . $rawUrl;
        }

        return $data;
    }

    private function assertClientOwnsIssue(array $issue, Client $client): void
    {
        $clientTag = 'client:' . $client->id;
        $labels = is_array($issue['labels'] ?? null) ? $issue['labels'] : [];
        $clientUserId = $client->tracker_user_id;

        if (!in_array($clientTag, $labels, true) && (!$clientUserId || (string) ($issue['created_by'] ?? '') !== (string) $clientUserId)) {
            abort(403, 'You do not have permission to access this task.');
        }
    }

    private function generateProjectKey(string $name, int $projectId): string
    {
        $clean = preg_replace('/[^A-Za-z]/', '', Str::ascii($name));
        $prefix = strtoupper(substr($clean ?: 'PRJ', 0, 3));
        return $prefix . $projectId;
    }

    private function request(string $method, string $path, array $data = []): array
    {
        $baseUrl = $this->getUrl();
        $token = $this->getToken();

        if (!$baseUrl || !$token) {
            throw new \RuntimeException('Tracker integration is not connected.');
        }

        $http = Http::timeout(25)
            ->withToken($token)
            ->withHeaders(['Accept' => 'application/json']);

        $res = match (strtolower($method)) {
            'get' => $http->get("{$baseUrl}{$path}", $data),
            'post' => $http->post("{$baseUrl}{$path}", $data),
            'put' => $http->put("{$baseUrl}{$path}", $data),
            'delete' => $http->delete("{$baseUrl}{$path}", $data),
            default => throw new \InvalidArgumentException("Unsupported method {$method}"),
        };

        if (!$res->successful()) {
            $msg = $res->json('message') ?: 'Tracker API error (HTTP ' . $res->status() . ')';
            throw new \RuntimeException($msg);
        }

        return $res->json() ?? [];
    }
}
