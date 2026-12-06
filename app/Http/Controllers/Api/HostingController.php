<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Currency;
use App\Models\HostingSubscription;
use App\Models\Invoice;
use App\Models\Server;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class HostingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = HostingSubscription::with(['client:id,name,company_name,email,currency_code', 'server:id,name,provider,ip_address,monthly_cost,currency_code']);

        if ($request->has('client_id') && $request->client_id) {
            $query->where('client_id', $request->client_id);
        }

        if ($request->has('server_id') && $request->server_id) {
            $query->where('server_id', $request->server_id);
        }

        if ($request->has('status') && $request->status && $request->status !== 'ALL') {
            $query->where('status', $request->status);
        }

        $subscriptions = $query->orderBy('renewal_date', 'asc')->get();

        // Automatically flag subscriptions that are expired or expiring soon
        foreach ($subscriptions as $sub) {
            $days = $sub->days_until_renewal;
            if ($days < 0 && $sub->status === 'active') {
                $sub->status = 'expired';
                $sub->save();
            } elseif ($days >= 0 && $days <= 7 && $sub->status === 'active') {
                $sub->status = 'expiring_soon';
                $sub->save();
            }
        }

        // Base Currency & Exchange Rates
        $baseCurrency = Currency::where('is_default', true)->first() ?: Currency::first();
        $currencies = Currency::all()->keyBy('code');

        // Calculate Monthly Recurring Metrics converted to Base Currency
        $totalMonthlyRevenueBase = 0;
        $totalMonthlyCostBase = 0;

        foreach ($subscriptions as $sub) {
            $curr = $currencies->get($sub->currency_code);
            $rate = $curr ? (float)$curr->exchange_rate : 1.0;

            // Normalize cycle to monthly equivalent
            $multiplier = match ($sub->billing_cycle) {
                'annual' => 1 / 12,
                'semi_annual' => 1 / 6,
                'quarterly' => 1 / 3,
                default => 1,
            };

            $totalMonthlyRevenueBase += ((float)$sub->client_price * $multiplier) * $rate;
            $totalMonthlyCostBase += ((float)$sub->provider_cost * $multiplier) * $rate;
        }

        // Also add server node monthly costs
        $servers = Server::all();
        foreach ($servers as $srv) {
            $curr = $currencies->get($srv->currency_code);
            $rate = $curr ? (float)$curr->exchange_rate : 1.0;
            $totalMonthlyCostBase += (float)$srv->monthly_cost * $rate;
        }

        $netMonthlyProfitBase = $totalMonthlyRevenueBase - $totalMonthlyCostBase;
        $profitMarginPct = $totalMonthlyRevenueBase > 0
            ? round(($netMonthlyProfitBase / $totalMonthlyRevenueBase) * 100, 1)
            : 0;

        $expiringCount = $subscriptions->filter(fn($s) => $s->days_until_renewal >= 0 && $s->days_until_renewal <= 7)->count();
        $expiredCount = $subscriptions->filter(fn($s) => $s->days_until_renewal < 0)->count();

        return response()->json([
            'subscriptions' => $subscriptions,
            'metrics' => [
                'total_subscriptions' => $subscriptions->count(),
                'active_count' => $subscriptions->where('status', 'active')->count(),
                'expiring_soon_count' => $expiringCount,
                'expired_count' => $expiredCount,
                'monthly_revenue_base' => round($totalMonthlyRevenueBase, 2),
                'monthly_cost_base' => round($totalMonthlyCostBase, 2),
                'monthly_net_profit_base' => round($netMonthlyProfitBase, 2),
                'profit_margin_pct' => $profitMarginPct,
                'base_currency' => $baseCurrency,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'server_id' => 'nullable|exists:servers,id',
            'service_name' => 'required|string|max:100',
            'domain_name' => 'nullable|string|max:150',
            'server_ip' => 'nullable|string|max:45',
            'billing_cycle' => 'required|in:monthly,quarterly,semi_annual,annual',
            'currency_code' => 'required|string|max:10',
            'client_price' => 'required|numeric|min:0',
            'provider_cost' => 'nullable|numeric|min:0',
            'renewal_date' => 'required|date',
            'status' => 'nullable|in:active,expiring_soon,expired,suspended',
            'auto_invoice' => 'nullable|boolean',
            'notes' => 'nullable|string',
        ]);

        $validated['provider_cost'] = $validated['provider_cost'] ?? 0;
        $validated['status'] = $validated['status'] ?? 'active';
        $validated['auto_invoice'] = (bool) ($validated['auto_invoice'] ?? true);

        // Auto-fill server IP if linked to a server
        if (!empty($validated['server_id']) && empty($validated['server_ip'])) {
            $srv = Server::find($validated['server_id']);
            if ($srv) $validated['server_ip'] = $srv->ip_address;
        }

        $subscription = HostingSubscription::create($validated);
        $subscription->load(['client:id,name,company_name,email,currency_code', 'server:id,name,provider,ip_address']);

        return response()->json([
            'message' => 'Hosting subscription created successfully',
            'subscription' => $subscription,
        ], 201);
    }

    public function update(Request $request, HostingSubscription $subscription): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'server_id' => 'nullable|exists:servers,id',
            'service_name' => 'required|string|max:100',
            'domain_name' => 'nullable|string|max:150',
            'server_ip' => 'nullable|string|max:45',
            'billing_cycle' => 'required|in:monthly,quarterly,semi_annual,annual',
            'currency_code' => 'required|string|max:10',
            'client_price' => 'required|numeric|min:0',
            'provider_cost' => 'nullable|numeric|min:0',
            'renewal_date' => 'required|date',
            'status' => 'required|in:active,expiring_soon,expired,suspended',
            'auto_invoice' => 'nullable|boolean',
            'notes' => 'nullable|string',
        ]);

        $validated['provider_cost'] = $validated['provider_cost'] ?? 0;

        $subscription->update($validated);
        $subscription->load(['client:id,name,company_name,email,currency_code', 'server:id,name,provider,ip_address']);

        return response()->json([
            'message' => 'Hosting subscription updated',
            'subscription' => $subscription,
        ]);
    }

    public function destroy(HostingSubscription $subscription): JsonResponse
    {
        $subscription->delete();
        return response()->json(['message' => 'Hosting subscription deleted']);
    }

    /**
     * 1-Click Generate Renewal Invoice for this subscription
     */
    public function generateInvoice(HostingSubscription $subscription): JsonResponse
    {
        $subscription->load(['client', 'server']);
        $client = $subscription->client;

        if (!$client) {
            return response()->json(['message' => 'Client not found for this subscription'], 422);
        }

        $currency = Currency::where('code', $subscription->currency_code)->first();
        $currencySymbol = $currency ? $currency->symbol : '$';

        $invNumber = 'INV-' . date('Y') . '-' . str_pad(Invoice::count() + 1, 4, '0', STR_PAD_LEFT);
        $cycleLabel = ucfirst(str_replace('_', ' ', $subscription->billing_cycle));

        $itemDescription = "{$subscription->service_name} ({$cycleLabel} Subscription Renewal)";
        $meta = [];
        if ($subscription->domain_name) $meta[] = "Domain: {$subscription->domain_name}";
        if ($subscription->server_ip) $meta[] = "Server IP: {$subscription->server_ip}";
        if ($subscription->server) $meta[] = "Host Node: {$subscription->server->name}";
        if (!empty($meta)) {
            $itemDescription .= "\n" . implode(' | ', $meta);
        }

        $total = (float)$subscription->client_price;

        return DB::transaction(function () use ($subscription, $client, $currencySymbol, $invNumber, $itemDescription, $total, $cycleLabel) {
            $invoice = Invoice::create([
                'invoice_number' => $invNumber,
                'client_id' => $client->id,
                'project_id' => null,
                'category' => 'VPS & Shared Hosting Renewal',
                'currency_code' => $subscription->currency_code,
                'currency_symbol' => $currencySymbol,
                'issue_date' => Carbon::now()->toDateString(),
                'due_date' => $subscription->renewal_date->toDateString(),
                'subtotal' => $total,
                'tax_rate' => 0,
                'tax_amount' => 0,
                'discount' => 0,
                'total' => $total,
                'status' => 'sent',
                'payment_method' => 'Direct Wire / UPI / Stripe',
                'notes' => "Hosting & Server subscription renewal for {$cycleLabel} cycle. Service active for {$subscription->domain_name}.",
            ]);

            $invoice->items()->create([
                'description' => $itemDescription,
                'quantity' => 1,
                'unit_price' => $total,
                'total' => $total,
            ]);

            $clientDisplayName = $client->company_name ?: $client->name;
            return response()->json([
                'message' => "Invoice {$invNumber} generated successfully for {$clientDisplayName}!",
                'invoice' => $invoice->load(['client', 'items']),
            ], 201);
        });
    }

    /**
     * Renew subscription: advances renewal date by billing cycle
     */
    public function renewSubscription(HostingSubscription $subscription): JsonResponse
    {
        $currentDate = $subscription->renewal_date ?: Carbon::now();
        $nextDate = match ($subscription->billing_cycle) {
            'annual' => (clone $currentDate)->addYear(),
            'semi_annual' => (clone $currentDate)->addMonths(6),
            'quarterly' => (clone $currentDate)->addMonths(3),
            default => (clone $currentDate)->addMonth(),
        };

        $subscription->update([
            'renewal_date' => $nextDate,
            'status' => 'active',
        ]);

        return response()->json([
            'message' => "Subscription renewed! Next renewal date: {$nextDate->toDateString()}",
            'subscription' => $subscription->load(['client', 'server']),
        ]);
    }
}
