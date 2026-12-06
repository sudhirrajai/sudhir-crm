<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Currency;
use App\Models\Server;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServerController extends Controller
{
    public function index(): JsonResponse
    {
        $servers = Server::with(['subscriptions.client:id,name,company_name,currency_code'])->get();

        // Base currency and rates
        $baseCurrency = Currency::where('is_default', true)->first() ?: Currency::first();
        $currencies = Currency::all()->keyBy('code');

        $result = $servers->map(function ($server) use ($currencies, $baseCurrency) {
            $srvCurr = $currencies->get($server->currency_code);
            $srvRate = $srvCurr ? (float)$srvCurr->exchange_rate : 1.0;
            $monthlyCostBase = (float)$server->monthly_cost * $srvRate;

            $totalMonthlyRevenueBase = 0;
            foreach ($server->subscriptions as $sub) {
                if ($sub->status !== 'suspended') {
                    $subCurr = $currencies->get($sub->currency_code);
                    $subRate = $subCurr ? (float)$subCurr->exchange_rate : 1.0;

                    $multiplier = match ($sub->billing_cycle) {
                        'annual' => 1 / 12,
                        'semi_annual' => 1 / 6,
                        'quarterly' => 1 / 3,
                        default => 1,
                    };

                    $totalMonthlyRevenueBase += ((float)$sub->client_price * $multiplier) * $subRate;
                }
            }

            $netMonthlyProfitBase = $totalMonthlyRevenueBase - $monthlyCostBase;
            $marginPct = $totalMonthlyRevenueBase > 0
                ? round(($netMonthlyProfitBase / $totalMonthlyRevenueBase) * 100, 1)
                : ($monthlyCostBase > 0 ? -100 : 0);

            return [
                'id' => $server->id,
                'name' => $server->name,
                'provider' => $server->provider,
                'ip_address' => $server->ip_address,
                'hostname' => $server->hostname,
                'specs' => $server->specs,
                'monthly_cost' => (float)$server->monthly_cost,
                'currency_code' => $server->currency_code,
                'status' => $server->status,
                'purchase_date' => $server->purchase_date ? $server->purchase_date->format('Y-m-d') : null,
                'expiry_date' => $server->expiry_date ? $server->expiry_date->format('Y-m-d') : null,
                'notes' => $server->notes,
                'active_accounts_count' => $server->subscriptions->where('status', 'active')->count(),
                'total_subscriptions_count' => $server->subscriptions->count(),
                'monthly_cost_base' => round($monthlyCostBase, 2),
                'monthly_revenue_base' => round($totalMonthlyRevenueBase, 2),
                'net_monthly_profit_base' => round($netMonthlyProfitBase, 2),
                'margin_pct' => $marginPct,
                'subscriptions' => $server->subscriptions,
            ];
        });

        return response()->json([
            'servers' => $result,
            'base_currency' => $baseCurrency,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'provider' => 'required|string|max:50',
            'ip_address' => 'nullable|string|max:45',
            'hostname' => 'nullable|string|max:100',
            'specs' => 'nullable|string|max:150',
            'monthly_cost' => 'required|numeric|min:0',
            'currency_code' => 'required|string|max:10',
            'status' => 'nullable|in:running,online,maintenance,offline',
            'purchase_date' => 'nullable|date',
            'expiry_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $validated['status'] = ($validated['status'] ?? 'running') === 'online' ? 'running' : ($validated['status'] ?? 'running');

        $server = Server::create($validated);

        return response()->json([
            'message' => 'Server node added successfully',
            'server' => $server,
        ], 201);
    }

    public function update(Request $request, Server $server): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'provider' => 'required|string|max:50',
            'ip_address' => 'nullable|string|max:45',
            'hostname' => 'nullable|string|max:100',
            'specs' => 'nullable|string|max:150',
            'monthly_cost' => 'required|numeric|min:0',
            'currency_code' => 'required|string|max:10',
            'status' => 'nullable|in:running,online,maintenance,offline',
            'purchase_date' => 'nullable|date',
            'expiry_date' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        $validated['status'] = ($validated['status'] ?? 'running') === 'online' ? 'running' : ($validated['status'] ?? 'running');

        $server->update($validated);

        return response()->json([
            'message' => 'Server node updated successfully',
            'server' => $server,
        ]);
    }

    public function destroy(Server $server): JsonResponse
    {
        if ($server->subscriptions()->count() > 0) {
            return response()->json([
                'message' => 'Cannot delete server with active client subscriptions. Please reassign or delete them first.',
            ], 422);
        }

        $server->delete();
        return response()->json(['message' => 'Server deleted successfully']);
    }
}
