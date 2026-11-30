<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Folder;
use App\Models\CrmFile;
use App\Models\CrmSetting;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Document::with(['client:id,name,company_name,currency_code', 'project:id,name']);

        if ($request->has('client_id') && $request->client_id) {
            $query->where('client_id', $request->client_id);
        }

        if ($request->has('project_id') && $request->project_id) {
            $query->where('project_id', $request->project_id);
        }

        if ($request->has('doc_type') && $request->doc_type && $request->doc_type !== 'ALL') {
            $query->where('doc_type', $request->doc_type);
        }

        if ($request->has('status') && $request->status && $request->status !== 'ALL') {
            $query->where('status', $request->status);
        }

        if ($request->has('search') && $request->search) {
            $s = $request->search;
            $query->where(function ($q) use ($s) {
                $q->where('title', 'like', "%{$s}%")
                  ->orWhere('content', 'like', "%{$s}%");
            });
        }

        $documents = $query->orderBy('updated_at', 'desc')->get();

        $metrics = [
            'total' => Document::count(),
            'brd_count' => Document::where('doc_type', 'brd')->count(),
            'proposal_count' => Document::where('doc_type', 'proposal')->count(),
            'sow_count' => Document::where('doc_type', 'sow')->count(),
            'timeline_count' => Document::where('doc_type', 'timeline')->count(),
            'approved_count' => Document::where('status', 'approved')->count(),
            'signed_count' => Document::where('status', 'signed')->count(),
        ];

        return response()->json([
            'documents' => $documents,
            'metrics' => $metrics,
        ]);
    }

    public function show(Document $document): JsonResponse
    {
        $document->load(['client:id,name,company_name,email,currency_code', 'project:id,name,start_date,deadline,budget']);
        return response()->json($document);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:150',
            'doc_type' => 'sometimes|required|string|max:80',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'status' => 'sometimes|required|in:draft,in_review,approved,signed',
            'version' => 'nullable|string|max:20',
            'content' => 'nullable|string',
            'sections' => 'nullable|array',
            'metadata' => 'nullable|array',
        ]);

        if (isset($validated['doc_type'])) {
            $this->ensureTypeExists($validated['doc_type']);
        }

        // If content is empty and a template type is chosen, auto-generate standard template
        if (empty($validated['content'])) {
            $validated['content'] = $this->getDefaultTemplateContent($validated['doc_type'], $validated['title']);
        }

        $document = Document::create($validated);
        $document->load(['client:id,name,company_name', 'project:id,name']);

        $this->syncDocumentToFileManager($document);

        return response()->json([
            'message' => 'Document created successfully',
            'document' => $document,
        ], 201);
    }

    public function update(Request $request, Document $document): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:150',
            'doc_type' => 'sometimes|required|string|max:80',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'status' => 'sometimes|required|in:draft,in_review,approved,signed',
            'version' => 'nullable|string|max:20',
            'content' => 'nullable|string',
            'sections' => 'nullable|array',
            'metadata' => 'nullable|array',
        ]);

        if (isset($validated['doc_type'])) {
            $this->ensureTypeExists($validated['doc_type']);
        }

        $document->update($validated);
        $document->load(['client:id,name,company_name', 'project:id,name']);

        $this->syncDocumentToFileManager($document);

        return response()->json([
            'message' => 'Document updated successfully',
            'document' => $document,
        ]);
    }

    public function destroy(Document $document): JsonResponse
    {
        $this->deleteDocumentFromFileManager($document);
        $document->delete();
        return response()->json(['message' => 'Document deleted successfully']);
    }

    private function syncDocumentToFileManager(Document $document): void
    {
        try {
            $docsFolder = Folder::firstOrCreate(
                ['name' => 'Docs'],
                ['color' => 'yellow']
            );

            $fileName = 'doc_' . $document->id . '.html';
            $filePath = 'crm_files/docs/' . $fileName;
            Storage::disk('public')->put($filePath, $document->content ?? '');

            CrmFile::updateOrCreate(
                ['file_path' => $filePath],
                [
                    'folder_id' => $docsFolder->id,
                    'client_id' => $document->client_id,
                    'project_id' => $document->project_id,
                    'name' => $document->title,
                    'original_name' => $document->title . ' (' . strtoupper($document->doc_type) . ').html',
                    'file_size' => strlen($document->content ?? ''),
                    'mime_type' => 'text/html',
                    'file_type' => 'document',
                    'notes' => 'Generated from BRD & Document Creator (' . $document->status . ')',
                ]
            );
        } catch (\Throwable $e) {
            \Log::error('Failed to sync document to file manager: ' . $e->getMessage());
        }
    }

    private function deleteDocumentFromFileManager(Document $document): void
    {
        try {
            $fileName = 'doc_' . $document->id . '.html';
            $filePath = 'crm_files/docs/' . $fileName;
            if (Storage::disk('public')->exists($filePath)) {
                Storage::disk('public')->delete($filePath);
            }
            CrmFile::where('file_path', $filePath)->delete();
        } catch (\Throwable $e) {
            \Log::error('Failed to delete document from file manager: ' . $e->getMessage());
        }
    }

    public function uploadImage(Request $request): JsonResponse
    {
        $request->validate([
            'image' => 'required|image|max:15360', // 15MB
        ]);

        $path = $request->file('image')->store('document_images', 'public');
        $url = '/storage/' . $path;

        return response()->json([
            'url' => $url,
            'path' => $path,
            'message' => 'Image uploaded successfully',
        ]);
    }

    public function getTemplates(): JsonResponse
    {
        return response()->json([
            'brd' => $this->getDefaultTemplateContent('brd', 'Project Business Requirements Document'),
            'proposal' => $this->getDefaultTemplateContent('proposal', 'Client Project Proposal & Scope'),
            'sow' => $this->getDefaultTemplateContent('sow', 'Statement of Work (SOW) Agreement'),
            'timeline' => $this->getDefaultTemplateContent('timeline', 'Project Delivery Timeline & Milestones'),
            'technical_spec' => $this->getDefaultTemplateContent('technical_spec', 'Technical Architecture Specification'),
        ]);
    }

    private function getDefaultTemplateContent(string $type, string $title): string
    {
        return match ($type) {
            'brd' => "<h2>{$title}</h2>
<p><strong>Version:</strong> 1.0 &nbsp;|&nbsp; <strong>Owner:</strong> Lead Engineer &nbsp;|&nbsp; <strong>Confidentiality:</strong> Internal / Client</p>
<hr />
<h3>1. Executive Summary &amp; Project Purpose</h3>
<p>This Business Requirements Document (BRD) defines the end-to-end functional and technical scope, deliverables, and acceptance standards for the custom development project.</p>

<h3>2. Business Objectives &amp; Success Criteria</h3>
<ul>
    <li><strong>Objective 1:</strong> Automate manual business operations, invoicing, and client deliverable workflows.</li>
    <li><strong>Objective 2:</strong> Achieve sub-200ms API response latency with modular cloud hosting infrastructure.</li>
    <li><strong>Success Metrics:</strong> 99.9% uptime, zero critical vulnerabilities, and positive client UAT sign-off.</li>
</ul>

<h3>3. User Personas &amp; Stakeholders</h3>
<table style=\"width:100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;\">
    <thead>
        <tr style=\"background-color: #f3f4f6;\">
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Role</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Key Responsibilities</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Access Level</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Client Stakeholder</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Review milestones, approve invoices, monitor deliverables</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Client Portal</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Lead Engineer</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Full-stack development, server operations, release management</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Admin / Superuser</td>
        </tr>
    </tbody>
</table>

<h3>4. Functional Requirements</h3>
<h4>Module A: Core Business Platform &amp; API</h4>
<p>Production-grade RESTful APIs providing real-time data synchronisation, multi-currency conversion, and audit logging.</p>

<h4>Module B: Infrastructure &amp; Cloud Deployment</h4>
<p>Configured Nginx reverse proxy with automated SSL certificate renewal (Let's Encrypt), Redis caching layer, and automated database backups.</p>

<h3>5. Assumptions &amp; Sign-Off</h3>
<p>Development begins upon deposit receipt. Milestone reviews occur every sprint.</p>",

            'proposal' => "<h2>{$title}</h2>
<p><strong>Prepared For:</strong> Valued Client &nbsp;|&nbsp; <strong>Commercial Proposal &amp; Technical Pitch</strong></p>
<hr />
<h3>1. Project Background &amp; Solution Overview</h3>
<p>We are delighted to present this technical and commercial proposal for building your enterprise digital platform. Our full-stack solution pairs high-speed UI responsiveness with battle-tested backend architecture.</p>

<h3>2. Deliverables Summary</h3>
<ul>
    <li><strong>Custom Web Application:</strong> High-performance modern dashboard built with React &amp; Tailwind CSS.</li>
    <li><strong>Backend REST API:</strong> Robust service layer powered by Laravel with token-based authentication.</li>
    <li><strong>Cloud Hosting &amp; Infrastructure:</strong> Dedicated VPS setup with automatic daily backups and SSL.</li>
    <li><strong>Documentation &amp; Handover:</strong> Full source code, architecture diagram, and staging walk-through.</li>
</ul>

<h3>3. Phased Implementation Roadmap</h3>
<table style=\"width:100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;\">
    <thead>
        <tr style=\"background-color: #f3f4f6;\">
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Phase</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Scope &amp; Milestones</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Timeline</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 1</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">UI Wireframes, DB Schema &amp; Initial Architecture</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 1 - 2</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 2</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Core CRUD Features, API Integrations &amp; Workflows</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 3 - 5</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 3</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Security Auditing, Client UAT &amp; VPS Production Deployment</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 6 - 7</td>
        </tr>
    </tbody>
</table>

<h3>4. Commercial Investment &amp; Terms</h3>
<p><strong>Payment Structure:</strong></p>
<ul>
    <li><strong>50% Initial Deposit:</strong> Commences development upon invoice issuance.</li>
    <li><strong>30% Milestone Sign-Off:</strong> Due upon completion of Phase 2 staging demo.</li>
    <li><strong>20% Production Release:</strong> Due upon production DNS cutover and handover.</li>
</ul>",

            'sow' => "<h2>{$title}</h2>
<p><strong>Statement of Work (SOW) Agreement</strong></p>
<hr />
<h3>1. Statement of Work Agreement</h3>
<p>This Statement of Work (SOW) specifies the exact deliverables, task boundaries, and explicit exclusions between the freelance contractor and the client.</p>

<h3>2. In-Scope Deliverables</h3>
<ul>
    <li>Implementation of custom features as approved in the BRD.</li>
    <li>Responsive user interface optimized for desktop, tablet, and mobile browsers.</li>
    <li>Automated database migration scripts, API seeders, and environment config templates.</li>
</ul>

<h3>3. Explicit Out-of-Scope Exclusions</h3>
<ul>
    <li>Copywriting, custom marketing graphics, and third-party stock asset licenses.</li>
    <li>Deprecated browser compatibility (e.g. Internet Explorer).</li>
    <li>Native iOS/Android App Store publishing unless defined in a signed addendum.</li>
</ul>

<h3>4. Acceptance &amp; Change Request Terms</h3>
<p>Any requests outside the in-scope items will be estimated separately under a formal written Change Order with agreed hourly or fixed pricing before work starts.</p>",

            'timeline' => "<h2>{$title}</h2>
<p><strong>Sprint Delivery Timeline &amp; Milestone Roadmap</strong></p>
<hr />
<table style=\"width:100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;\">
    <thead>
        <tr style=\"background-color: #f3f4f6;\">
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Sprint / Milestone</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Key Deliverables</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Duration</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Status</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 1: Architecture</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Technical Spec, ERD, Schema Migrations</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 1</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px; color: #10B981;\"><strong>Completed</strong></td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 2: Core Platform</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">REST APIs, Auth, Business Engine</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 2 - 3</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px; color: #3B82F6;\"><strong>In Progress</strong></td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 3: Frontend &amp; Integrations</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">React UI Views, Invoice Generation</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 4 - 5</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px; color: #6B7280;\">Scheduled</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Phase 4: UAT &amp; Launch</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Security audit, VPS Cloud setup, Handover</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 6 - 7</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px; color: #6B7280;\">Scheduled</td>
        </tr>
    </tbody>
</table>",

            default => "<h2>{$title}</h2>
<p>Project documentation, architectural overview, and technical specifications.</p>
<hr />
<h3>1. Overview</h3>
<p>Document details and scope specifications.</p>"
        };
    }

    private function builtInTypes(): array
    {
        return [
            ['key' => 'brd', 'label' => 'BRD (Requirements)', 'badgeCls' => 'badge--yellow'],
            ['key' => 'proposal', 'label' => 'Project Proposal', 'badgeCls' => 'badge--blue'],
            ['key' => 'sow', 'label' => 'Statement of Work (SOW)', 'badgeCls' => 'badge--ink'],
            ['key' => 'timeline', 'label' => 'Timeline & Milestones', 'badgeCls' => 'badge--pink'],
            ['key' => 'technical_spec', 'label' => 'Technical Spec', 'badgeCls' => ''],
            ['key' => 'contract', 'label' => 'Client Contract', 'badgeCls' => ''],
        ];
    }

    public function getTypes(): JsonResponse
    {
        $types = $this->builtInTypes();
        $byKey = [];
        foreach ($types as $t) {
            $byKey[$t['key']] = $t;
        }

        $custom = CrmSetting::get('custom_document_types', []);
        if (is_array($custom)) {
            foreach ($custom as $item) {
                if (is_array($item) && !empty($item['key']) && !isset($byKey[$item['key']])) {
                    $byKey[$item['key']] = [
                        'key' => $item['key'],
                        'label' => $item['label'] ?? Str::headline($item['key']),
                        'badgeCls' => $item['badgeCls'] ?? 'badge--blue',
                    ];
                }
            }
        }

        // Also include any distinct doc_types already in the documents table
        $existing = Document::select('doc_type')->distinct()->pluck('doc_type');
        foreach ($existing as $key) {
            if ($key && !isset($byKey[$key])) {
                $byKey[$key] = [
                    'key' => $key,
                    'label' => Str::headline($key),
                    'badgeCls' => 'badge--blue',
                ];
            }
        }

        return response()->json([
            'types' => array_values($byKey),
        ]);
    }

    public function storeType(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'label' => 'required|string|max:80',
        ]);

        $label = trim($validated['label']);
        $key = Str::slug($label, '_');
        if (empty($key)) {
            return response()->json(['message' => 'Invalid document type name'], 422);
        }

        $custom = CrmSetting::get('custom_document_types', []);
        if (!is_array($custom)) {
            $custom = [];
        }

        $exists = false;
        foreach ($this->builtInTypes() as $t) {
            if ($t['key'] === $key) {
                $exists = true;
                break;
            }
        }
        foreach ($custom as $t) {
            if (($t['key'] ?? '') === $key) {
                $exists = true;
                break;
            }
        }

        $newType = [
            'key' => $key,
            'label' => $label,
            'badgeCls' => 'badge--blue',
        ];

        if (!$exists) {
            $custom[] = $newType;
            CrmSetting::set('custom_document_types', $custom, 'documents');
        }

        return response()->json([
            'message' => 'Document type saved',
            'type' => $newType,
            'types' => $this->getTypes()->original['types'],
        ], 201);
    }

    private function ensureTypeExists(string $key): void
    {
        foreach ($this->builtInTypes() as $t) {
            if ($t['key'] === $key) {
                return;
            }
        }
        $custom = CrmSetting::get('custom_document_types', []);
        if (!is_array($custom)) {
            $custom = [];
        }
        foreach ($custom as $t) {
            if (($t['key'] ?? '') === $key) {
                return;
            }
        }
        $custom[] = [
            'key' => $key,
            'label' => Str::headline($key),
            'badgeCls' => 'badge--blue',
        ];
        CrmSetting::set('custom_document_types', $custom, 'documents');
    }

    public function downloadPdf(Document $document)
    {
        $pdf = Pdf::loadView('pdf.document', [
            'document' => $document,
        ])->setPaper('a4', 'portrait')->setOption('isRemoteEnabled', true);

        $filename = Str::slug($document->title ?: 'document-' . $document->id) . '.pdf';
        return $pdf->download($filename);
    }
}
