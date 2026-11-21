<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Client::withCount(['projects', 'invoices', 'deals'])
            ->with(['invoices' => function ($q) {
                $q->select('id', 'client_id', 'total', 'status', 'currency_code');
            }]);

        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('company_name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->has('status') && $request->status) {
            $query->where('status', $request->status);
        }

        $clients = $query->orderBy('name')->get()->map(function ($client) {
            $totalBilled = $client->invoices->where('status', 'paid')->sum('total');
            $outstanding = $client->invoices->whereIn('status', ['sent', 'overdue'])->sum('total');
            return array_merge($client->toArray(), [
                'total_billed' => (float)$totalBilled,
                'outstanding' => (float)$outstanding,
            ]);
        });

        return response()->json($clients);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'company_name' => 'nullable|string|max:255',
            'email' => 'required|email|max:255|unique:clients,email',
            'phone' => 'nullable|string|max:50',
            'currency_code' => 'required|string|max:10',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'country' => 'nullable|string|max:100',
            'tax_id' => 'nullable|string|max:50',
            'payment_terms' => 'nullable|string|max:50',
            'status' => 'required|in:active,inactive,lead',
            'notes' => 'nullable|string',
        ]);

        $client = Client::create($validated);
        return response()->json($client, 201);
    }

    public function show(Client $client): JsonResponse
    {
        $client->load(['projects', 'invoices.items', 'deals']);
        $totalBilled = $client->invoices->where('status', 'paid')->sum('total');
        $outstanding = $client->invoices->whereIn('status', ['sent', 'overdue'])->sum('total');

        return response()->json(array_merge($client->toArray(), [
            'total_billed' => (float)$totalBilled,
            'outstanding' => (float)$outstanding,
        ]));
    }

    public function update(Request $request, Client $client): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'company_name' => 'nullable|string|max:255',
            'email' => 'required|email|max:255|unique:clients,email,' . $client->id,
            'phone' => 'nullable|string|max:50',
            'currency_code' => 'required|string|max:10',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'country' => 'nullable|string|max:100',
            'tax_id' => 'nullable|string|max:50',
            'payment_terms' => 'nullable|string|max:50',
            'status' => 'required|in:active,inactive,lead',
            'notes' => 'nullable|string',
        ]);

        $client->update($validated);
        return response()->json($client);
    }

    public function destroy(Client $client): JsonResponse
    {
        $client->delete();
        return response()->json(['message' => 'Client deleted successfully']);
    }
}
