<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\CurrencyController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DealController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\ProjectController;
use Illuminate\Support\Facades\Route;

// Public Auth routes
Route::post('/login', [AuthController::class, 'login']);
Route::post('/sign-in', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/sign-up', [AuthController::class, 'register']);

// CRM Endpoints (can be accessed with or without sanctum auth for seamless local experience)
Route::get('/dashboard', [DashboardController::class, 'index']);
Route::get('/currencies', [CurrencyController::class, 'index']);

// Clients
Route::apiResource('clients', ClientController::class);

// Projects
Route::apiResource('projects', ProjectController::class);

// Deals / Pipelines
Route::apiResource('deals', DealController::class);

// Invoices
Route::apiResource('invoices', InvoiceController::class);
Route::post('/invoices/{invoice}/mark-paid', [InvoiceController::class, 'markAsPaid']);

// Protected user routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/sign-out', [AuthController::class, 'logout']);
});
