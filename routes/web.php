<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
*/

// Explicit static asset handler to ensure proper MIME types are always served
Route::get('/assets/{file}', function ($file) {
    $path = public_path('assets/' . $file);
    if (!file_exists($path)) {
        $path = base_path('frontend/build/assets/' . $file);
    }
    if (file_exists($path)) {
        $mime = 'application/octet-stream';
        if (str_ends_with($file, '.js') || str_ends_with($file, '.mjs')) {
            $mime = 'application/javascript';
        } elseif (str_ends_with($file, '.css')) {
            $mime = 'text/css';
        } elseif (str_ends_with($file, '.svg')) {
            $mime = 'image/svg+xml';
        } elseif (str_ends_with($file, '.png')) {
            $mime = 'image/png';
        } elseif (str_ends_with($file, '.jpg') || str_ends_with($file, '.jpeg')) {
            $mime = 'image/jpeg';
        }
        return response()->file($path, [
            'Content-Type' => $mime,
            'Cache-Control' => 'no-cache, must-revalidate',
        ]);
    }
    abort(404, 'Asset not found');
})->where('file', '.*');

// Explicit handler for Pica static template assets
Route::get('/pica/{file}', function ($file) {
    $path = public_path('pica/' . $file);
    if (!file_exists($path)) {
        $path = base_path('frontend/public/pica/' . $file);
    }
    if (file_exists($path)) {
        $mime = 'application/octet-stream';
        if (str_ends_with($file, '.js') || str_ends_with($file, '.mjs')) {
            $mime = 'application/javascript';
        } elseif (str_ends_with($file, '.css')) {
            $mime = 'text/css';
        } elseif (str_ends_with($file, '.svg')) {
            $mime = 'image/svg+xml';
        }
        return response()->file($path, [
            'Content-Type' => $mime,
            'Cache-Control' => 'no-cache, must-revalidate',
        ]);
    }
    abort(404, 'Pica asset not found');
})->where('file', '.*');

// Direct storage file handler (prevents SPA catch-all from serving index.html for uploaded files)
Route::get('/storage/{path}', function ($path) {
    $safePath = ltrim(str_replace(['..', '\\'], ['', '/'], $path), '/');
    $fullPath = storage_path('app/public/' . $safePath);
    if (file_exists($fullPath) && is_file($fullPath)) {
        $mime = mime_content_type($fullPath) ?: 'application/octet-stream';
        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
    abort(404, 'File not found');
})->where('path', '.*');

// React Single Page Application (SPA) fallback
Route::get('/{any?}', function () {
    $indexPath = public_path('index.html');
    if (!file_exists($indexPath)) {
        $indexPath = base_path('frontend/build/index.html');
    }
    if (file_exists($indexPath)) {
        return response(file_get_contents($indexPath))
            ->header('Content-Type', 'text/html; charset=UTF-8');
    }
    return view('welcome');
})->where('any', '^(?!api).*$');
