<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\ClientPortalController;
use App\Http\Controllers\Api\CurrencyController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DealController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\FileManagerController;
use App\Http\Controllers\Api\HostingController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\ServerController;
use App\Http\Controllers\Api\TimeLogController;
use App\Http\Controllers\Api\TrackerController;
use Illuminate\Support\Facades\Route;

// Public Auth routes (Register is disabled as requested)
Route::post('/login', [AuthController::class, 'login']);
Route::post('/sign-in', [AuthController::class, 'login']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);
Route::post('/change-password', [AuthController::class, 'changePassword']);
Route::get('/profile', [AuthController::class, 'getProfile']);
Route::post('/profile', [AuthController::class, 'updateProfile']);
Route::put('/profile', [AuthController::class, 'updateProfile']);
Route::post('/logout', [AuthController::class, 'logout']);
Route::post('/sign-out', [AuthController::class, 'logout']);

// CRM Endpoints (can be accessed with or without sanctum auth for seamless local experience)
Route::get('/dashboard', [DashboardController::class, 'index']);

// Currencies
Route::apiResource('currencies', CurrencyController::class);
Route::post('/currencies/{currency}/set-default', [CurrencyController::class, 'setDefault']);

// Clients
Route::apiResource('clients', ClientController::class);

// Projects
Route::apiResource('projects', ProjectController::class);
Route::post('/projects/{project}/warranty/share', [ProjectController::class, 'shareWarranty']);
Route::get('/public/warranty/{token}', [ProjectController::class, 'publicWarranty']);
Route::get('/projects/{project}/time-logs', [TimeLogController::class, 'index']);
Route::post('/projects/{project}/time-logs', [TimeLogController::class, 'store']);
Route::put('/time-logs/{timeLog}', [TimeLogController::class, 'update']);
Route::post('/time-logs/{timeLog}/pause', [TimeLogController::class, 'pause']);
Route::post('/time-logs/{timeLog}/resume', [TimeLogController::class, 'resume']);
Route::post('/time-logs/{timeLog}/stop', [TimeLogController::class, 'stop']);
Route::delete('/time-logs/{timeLog}', [TimeLogController::class, 'destroy']);

// Deals / Pipelines
Route::apiResource('deals', DealController::class);

// Invoices
Route::apiResource('invoices', InvoiceController::class);
Route::post('/invoices/{invoice}/mark-paid', [InvoiceController::class, 'markAsPaid']);
Route::post('/invoices/{invoice}/payments', [InvoiceController::class, 'recordPayment']);
Route::delete('/invoices/{invoice}/payments/{payment}', [InvoiceController::class, 'deletePayment']);
Route::post('/invoices/{invoice}/share', [InvoiceController::class, 'share']);
Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'downloadPdf']);
Route::get('/public/invoices/{token}', [InvoiceController::class, 'publicShow']);
Route::get('/public/invoices/{token}/pdf', [InvoiceController::class, 'publicDownloadPdf']);

// VPS, Hosting Subscriptions & Server Margin Tracker
Route::apiResource('servers', ServerController::class);
Route::apiResource('hosting-subscriptions', HostingController::class)->parameters(['hosting-subscriptions' => 'subscription']);
Route::post('/hosting-subscriptions/{subscription}/generate-invoice', [HostingController::class, 'generateInvoice']);
Route::post('/hosting-subscriptions/{subscription}/renew', [HostingController::class, 'renewSubscription']);

// Document & Proposal Creator (BRD, Proposals, Timelines, SOW, Custom Types)
Route::get('/documents/types', [DocumentController::class, 'getTypes']);
Route::post('/documents/types', [DocumentController::class, 'storeType']);
Route::get('/documents/templates', [DocumentController::class, 'getTemplates']);
Route::post('/documents/upload-image', [DocumentController::class, 'uploadImage']);
Route::get('/documents/{document}/pdf', [DocumentController::class, 'downloadPdf']);
Route::apiResource('documents', DocumentController::class);

// AI Document Agent & Studio Settings
Route::get('/settings/ai', [\App\Http\Controllers\Api\AiController::class, 'getSettings']);
Route::post('/settings/ai', [\App\Http\Controllers\Api\AiController::class, 'updateSettings']);
Route::post('/ai/test-connection', [\App\Http\Controllers\Api\AiController::class, 'testConnection']);
Route::post('/ai/generate-document', [\App\Http\Controllers\Api\AiController::class, 'generateDocument']);

// File & Folder Manager (Client & Project Docs Repository)
Route::get('/files', [FileManagerController::class, 'index']);
Route::post('/files/folders', [FileManagerController::class, 'createFolder']);
Route::put('/files/folders/{folder}', [FileManagerController::class, 'updateFolder']);
Route::delete('/files/folders/{folder}', [FileManagerController::class, 'deleteFolder']);
Route::post('/files/upload', [FileManagerController::class, 'uploadFile']);
Route::put('/files/{file}', [FileManagerController::class, 'updateFile']);
Route::delete('/files/{file}', [FileManagerController::class, 'deleteFile']);
Route::get('/files/{file}/view', [FileManagerController::class, 'viewFile']);
Route::get('/files/{file}/download', [FileManagerController::class, 'downloadFile']);

// Client Portal (Client-facing login & scoped projects/invoices)
Route::get('/client-portal/branding', [ClientPortalController::class, 'branding']);
Route::post('/client-portal/login', [ClientPortalController::class, 'login']);
Route::post('/client-portal/logout', [ClientPortalController::class, 'logout']);
Route::get('/client-portal/dashboard', [ClientPortalController::class, 'dashboard']);
Route::get('/client-portal/projects/{project}', [ClientPortalController::class, 'showProject']);
Route::post('/client-portal/projects/{project}/tasks', [ClientPortalController::class, 'storeProjectTask']);
Route::put('/client-portal/projects/{project}/tasks/{taskId}', [ClientPortalController::class, 'updateProjectTask']);
Route::delete('/client-portal/projects/{project}/tasks/{taskId}', [ClientPortalController::class, 'deleteProjectTask']);
Route::get('/client-portal/invoices/{invoice}/pdf', [ClientPortalController::class, 'downloadInvoicePdf']);

// Project Tracker Integration (tracker.vmcore.in)
Route::get('/tracker/settings', [TrackerController::class, 'getSettings']);
Route::post('/tracker/connect', [TrackerController::class, 'connect']);
Route::post('/tracker/sync-all', [TrackerController::class, 'syncAll']);
Route::get('/projects/{project}/tracker', [TrackerController::class, 'projectBoard']);
Route::post('/projects/{project}/tracker/issues', [TrackerController::class, 'storeIssue']);
Route::put('/projects/{project}/tracker/issues/{issueId}', [TrackerController::class, 'updateIssue']);
Route::delete('/projects/{project}/tracker/issues/{issueId}', [TrackerController::class, 'destroyIssue']);
Route::get('/tracker/issues/{issueId}/comments', [TrackerController::class, 'comments']);
Route::post('/tracker/issues/{issueId}/comments', [TrackerController::class, 'storeComment']);
Route::delete('/tracker/comments/{commentId}', [TrackerController::class, 'destroyComment']);
Route::post('/tracker/upload', [TrackerController::class, 'upload']);

// Client Portal Tracker Endpoints
Route::get('/client-portal/projects/{project}/tracker', [ClientPortalController::class, 'trackerBoard']);
Route::post('/client-portal/projects/{project}/tracker/issues', [ClientPortalController::class, 'storeTrackerIssue']);
Route::put('/client-portal/projects/{project}/tracker/issues/{issueId}', [ClientPortalController::class, 'updateTrackerIssue']);
Route::delete('/client-portal/projects/{project}/tracker/issues/{issueId}', [ClientPortalController::class, 'destroyTrackerIssue']);
Route::get('/client-portal/tracker/issues/{issueId}/comments', [ClientPortalController::class, 'trackerComments']);
Route::post('/client-portal/tracker/issues/{issueId}/comments', [ClientPortalController::class, 'storeTrackerComment']);
Route::post('/client-portal/tracker/upload', [ClientPortalController::class, 'uploadTrackerAttachment']);

// Protected user routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/sign-out', [AuthController::class, 'logout']);
});
