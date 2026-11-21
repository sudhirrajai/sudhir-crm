<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
| Serves the Freelancer CRM React Single Page Application (SPA).
| All non-API routes serve the Ecme React template SPA.
*/

Route::get('/{any?}', function () {
    $indexPath = base_path('frontend/build/index.html');
    if (file_exists($indexPath)) {
        return response(file_get_contents($indexPath))
            ->header('Content-Type', 'text/html');
    }
    return view('welcome');
})->where('any', '^(?!api).*$');
