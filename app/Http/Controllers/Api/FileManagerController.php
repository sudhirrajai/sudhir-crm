<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CrmFile;
use App\Models\Document;
use App\Models\Folder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class FileManagerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Ensure default Docs folder always exists
        Folder::firstOrCreate(
            ['name' => 'Docs'],
            ['color' => 'yellow']
        );

        $folderQuery = Folder::withCount('files')->with(['client:id,name,company_name', 'project:id,name']);
        $fileQuery = CrmFile::with(['client:id,name,company_name', 'project:id,name', 'folder:id,name,color']);

        // Filter by Client
        if ($request->has('client_id') && $request->client_id && $request->client_id !== 'ALL') {
            $folderQuery->where('client_id', $request->client_id);
            $fileQuery->where('client_id', $request->client_id);
        }

        // Filter by Project
        if ($request->has('project_id') && $request->project_id && $request->project_id !== 'ALL') {
            $folderQuery->where('project_id', $request->project_id);
            $fileQuery->where('project_id', $request->project_id);
        }

        $folderId = $request->get('folder_id', 'root');

        // Current Folder Filter (if not global search and not requesting all)
        if (!$request->filled('search') && $folderId !== 'all') {
            if ($folderId === 'root' || empty($folderId)) {
                $fileQuery->whereNull('folder_id');
                $folderQuery->whereNull('parent_id');
            } else {
                $fileQuery->where('folder_id', $folderId);
                $folderQuery->where('parent_id', $folderId);
            }
        }

        // Filter by File Type
        if ($request->has('file_type') && $request->file_type && $request->file_type !== 'ALL') {
            $fileQuery->where('file_type', $request->file_type);
        }

        // Search Filter
        if ($request->filled('search')) {
            $s = $request->search;
            $fileQuery->where(function ($q) use ($s) {
                $q->where('name', 'like', "%{$s}%")
                  ->orWhere('original_name', 'like', "%{$s}%")
                  ->orWhere('notes', 'like', "%{$s}%");
            });
            $folderQuery->where('name', 'like', "%{$s}%");
        }

        $folders = $folderQuery->orderBy('name')->get();
        $files = $fileQuery->orderBy('created_at', 'desc')->get();

        $currentFolder = null;
        if ($folderId && $folderId !== 'root') {
            $currentFolder = Folder::withCount('files')->with(['client:id,name,company_name', 'project:id,name'])->find($folderId);
        }

        $allFolders = Folder::withCount('files')->orderBy('name')->get();

        // Calculate Storage Metrics
        $totalBytes = CrmFile::sum('file_size');
        $totalCount = CrmFile::count();
        $docCount = CrmFile::where('file_type', 'document')->count();
        $imgCount = CrmFile::where('file_type', 'image')->count();
        $codeCount = CrmFile::where('file_type', 'code')->count();
        $archiveCount = CrmFile::where('file_type', 'archive')->count();

        return response()->json([
            'folders' => $folders,
            'all_folders' => $allFolders,
            'current_folder' => $currentFolder,
            'files' => $files,
            'metrics' => [
                'total_files' => $totalCount,
                'total_folders' => Folder::count(),
                'total_bytes' => $totalBytes,
                'formatted_total_size' => $this->formatBytes($totalBytes),
                'doc_count' => $docCount,
                'img_count' => $imgCount,
                'code_count' => $codeCount,
                'archive_count' => $archiveCount,
            ],
        ]);
    }

    public function createFolder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'parent_id' => 'nullable|exists:folders,id',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'color' => 'nullable|string|max:25',
        ]);

        $folder = Folder::create($validated);

        return response()->json([
            'message' => 'Folder created successfully',
            'folder' => $folder->loadCount('files'),
        ], 201);
    }

    public function updateFolder(Request $request, Folder $folder): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'parent_id' => 'nullable|exists:folders,id',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'color' => 'nullable|string|max:25',
        ]);

        $folder->update($validated);

        return response()->json([
            'message' => 'Folder updated successfully',
            'folder' => $folder->loadCount('files'),
        ]);
    }

    public function deleteFolder(Folder $folder): JsonResponse
    {
        // Delete all physical files in this folder
        foreach ($folder->files as $f) {
            if (Storage::disk('public')->exists($f->file_path)) {
                Storage::disk('public')->delete($f->file_path);
            }
            $f->delete();
        }

        $folder->delete();

        return response()->json(['message' => 'Folder and its files deleted successfully']);
    }

    public function uploadFile(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:51200', // up to 50MB
            'folder_id' => 'nullable|exists:folders,id',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'name' => 'nullable|string|max:200',
            'notes' => 'nullable|string',
        ]);

        $uploadedFile = $request->file('file');
        $origName = $uploadedFile->getClientOriginalName();
        $ext = strtolower($uploadedFile->getClientOriginalExtension());
        $mime = $uploadedFile->getMimeType();
        $size = $uploadedFile->getSize();

        // Categorize file type
        $type = 'other';
        if (in_array($ext, ['pdf', 'doc', 'docx', 'txt', 'rtf', 'md', 'xls', 'xlsx', 'csv', 'ppt', 'pptx'])) {
            $type = 'document';
        } elseif (in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'ico'])) {
            $type = 'image';
        } elseif (in_array($ext, ['zip', 'tar', 'gz', 'rar', '7z'])) {
            $type = 'archive';
        } elseif (in_array($ext, ['js', 'jsx', 'ts', 'tsx', 'php', 'py', 'json', 'sql', 'html', 'css', 'env', 'sh'])) {
            $type = 'code';
        }

        $path = $uploadedFile->store('crm_files', 'public');

        $customName = $request->input('name') ?: pathinfo($origName, PATHINFO_FILENAME);

        $folder = $request->input('folder_id') ? Folder::find($request->input('folder_id')) : null;

        $crmFile = CrmFile::create([
            'folder_id' => $folder?->id,
            'client_id' => $request->input('client_id') ?: $folder?->client_id,
            'project_id' => $request->input('project_id') ?: $folder?->project_id,
            'name' => $customName,
            'original_name' => $origName,
            'file_path' => $path,
            'file_size' => $size,
            'mime_type' => $mime,
            'file_type' => $type,
            'notes' => $request->input('notes'),
        ]);

        $crmFile->load(['client:id,name,company_name', 'project:id,name', 'folder:id,name,color']);

        return response()->json([
            'message' => 'File uploaded successfully',
            'file' => $crmFile,
        ], 201);
    }

    public function updateFile(Request $request, CrmFile $file): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:200',
            'folder_id' => 'nullable|exists:folders,id',
            'client_id' => 'nullable|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'notes' => 'nullable|string',
        ]);

        $file->update($validated);
        $file->load(['client:id,name,company_name', 'project:id,name', 'folder:id,name,color']);

        return response()->json([
            'message' => 'File updated successfully',
            'file' => $file,
        ]);
    }

    public function deleteFile(CrmFile $file): JsonResponse
    {
        if (Storage::disk('public')->exists($file->file_path)) {
            Storage::disk('public')->delete($file->file_path);
        }

        $file->delete();

        return response()->json(['message' => 'File deleted successfully']);
    }

    public function viewFile(CrmFile $file)
    {
        $fullPath = storage_path('app/public/' . $file->file_path);

        if (!file_exists($fullPath) && preg_match('/crm_files\/docs\/doc_(\d+)\.html$/', (string) $file->file_path, $matches)) {
            $doc = Document::find($matches[1]);
            if ($doc) {
                $html = (string) ($doc->content ?? '<p>Empty document.</p>');
                Storage::disk('public')->put($file->file_path, $html);
                return response($html, 200, [
                    'Content-Type' => 'text/html; charset=utf-8',
                    'Content-Disposition' => 'inline; filename="' . ($file->original_name ?: basename($file->file_path)) . '"',
                ]);
            }
        }

        if (!file_exists($fullPath)) {
            abort(404, 'File not found on server.');
        }

        $mime = $file->mime_type ?: (mime_content_type($fullPath) ?: 'application/octet-stream');
        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="' . ($file->original_name ?: basename($file->file_path)) . '"',
        ]);
    }

    public function downloadFile(CrmFile $file): BinaryFileResponse
    {
        $fullPath = storage_path('app/public/' . $file->file_path);
        if (!file_exists($fullPath)) {
            abort(404, 'File not found on server.');
        }

        return response()->download($fullPath, $file->original_name);
    }

    private function formatBytes(int $bytes): string
    {
        if ($bytes >= 1073741824) {
            return number_format($bytes / 1073741824, 2) . ' GB';
        } elseif ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2) . ' MB';
        } elseif ($bytes >= 1024) {
            return number_format($bytes / 1024, 1) . ' KB';
        }
        return $bytes . ' B';
    }
}
