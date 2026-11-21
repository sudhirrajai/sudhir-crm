<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DealController extends Controller
{
    public function index(): JsonResponse
    {
        $deals = Deal::with('client:id,name,company_name,currency_code')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($deals);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'nullable|exists:clients,id',
            'title' => 'required|string|max:255',
            'value' => 'required|numeric|min:0',
            'currency_code' => 'required|string|max:10',
            'stage' => 'required|in:lead,qualified,proposal_sent,negotiation,won,lost',
            'probability' => 'integer|min:0|max:100',
            'expected_close_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $deal = Deal::create($validated);
        $deal->load('client:id,name,company_name,currency_code');
        return response()->json($deal, 201);
    }

    public function update(Request $request, Deal $deal): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'nullable|exists:clients,id',
            'title' => 'sometimes|required|string|max:255',
            'value' => 'sometimes|required|numeric|min:0',
            'currency_code' => 'sometimes|required|string|max:10',
            'stage' => 'sometimes|required|in:lead,qualified,proposal_sent,negotiation,won,lost',
            'probability' => 'sometimes|integer|min:0|max:100',
            'expected_close_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $deal->update($validated);
        $deal->load('client:id,name,company_name,currency_code');
        return response()->json($deal);
    }

    public function destroy(Deal $deal): JsonResponse
    {
        $deal->delete();
        return response()->json(['message' => 'Deal deleted successfully']);
    }
}
