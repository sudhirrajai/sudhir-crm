<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class CrmFile extends Model
{
    use HasFactory;

    protected $fillable = [
        'folder_id',
        'client_id',
        'project_id',
        'name',
        'original_name',
        'file_path',
        'file_size',
        'mime_type',
        'file_type',
        'notes',
    ];

    protected $appends = ['url', 'formatted_size'];

    public function folder(): BelongsTo
    {
        return $this->belongsTo(Folder::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function getUrlAttribute(): string
    {
        return '/storage/' . ltrim((string) $this->file_path, '/');
    }

    public function getFormattedSizeAttribute(): string
    {
        $bytes = (int)$this->file_size;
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
