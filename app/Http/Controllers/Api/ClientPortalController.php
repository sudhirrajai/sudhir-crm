<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\CrmFile;
use App\Models\CrmSetting;
use App\Models\Document;
use App\Models\Invoice;
use App\Models\Project;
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
            ->get();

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
        $project->tasks = $project->tasks ?? [];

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

        return response()->json($data);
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
}
