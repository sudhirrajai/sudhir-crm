<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Currency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CurrencyController extends Controller
{
    public function index(): JsonResponse
    {
        $currencies = Currency::orderBy('is_default', 'desc')->orderBy('code')->get();
        $baseCurrency = Currency::where('is_default', true)->first() ?: Currency::first();

        return response()->json([
            'currencies' => $currencies,
            'base_currency' => $baseCurrency,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:10|unique:currencies,code',
            'symbol' => 'required|string|max:10',
            'name' => 'required|string|max:50',
            'exchange_rate' => 'required|numeric|min:0.0001',
            'is_default' => 'nullable|boolean',
        ]);

        $isDefault = !empty($validated['is_default']);

        return DB::transaction(function () use ($validated, $isDefault) {
            if ($isDefault) {
                Currency::where('is_default', true)->update(['is_default' => false]);
                $validated['exchange_rate'] = 1.0000;
            }

            $currency = Currency::create([
                'code' => strtoupper(trim($validated['code'])),
                'symbol' => trim($validated['symbol']),
                'name' => trim($validated['name']),
                'exchange_rate' => $validated['exchange_rate'],
                'is_default' => $isDefault,
            ]);

            return response()->json([
                'message' => 'Currency added successfully',
                'currency' => $currency,
            ], 201);
        });
    }

    public function update(Request $request, Currency $currency): JsonResponse
    {
        $validated = $request->validate([
            'symbol' => 'required|string|max:10',
            'name' => 'required|string|max:50',
            'exchange_rate' => 'required|numeric|min:0.0001',
        ]);

        // If it is the default currency, exchange rate stays 1.0000
        if ($currency->is_default) {
            $validated['exchange_rate'] = 1.0000;
        }

        $currency->update([
            'symbol' => trim($validated['symbol']),
            'name' => trim($validated['name']),
            'exchange_rate' => $validated['exchange_rate'],
        ]);

        return response()->json([
            'message' => 'Currency updated successfully',
            'currency' => $currency,
        ]);
    }

    public function destroy(Currency $currency): JsonResponse
    {
        if ($currency->is_default) {
            return response()->json([
                'message' => 'Cannot delete the default base currency. Please set another currency as default first.',
            ], 422);
        }

        $currency->delete();

        return response()->json([
            'message' => 'Currency removed successfully',
        ]);
    }

    public function setDefault(Currency $currency): JsonResponse
    {
        DB::transaction(function () use ($currency) {
            Currency::where('is_default', true)->update(['is_default' => false]);
            $currency->update([
                'is_default' => true,
                'exchange_rate' => 1.0000,
            ]);
        });

        return response()->json([
            'message' => "{$currency->code} is now set as the default base currency.",
            'currency' => $currency,
        ]);
    }
}
