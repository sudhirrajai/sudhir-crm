<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CrmSetting;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\Currency;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class InvoiceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Invoice::with(['client:id,name,company_name,email,currency_code', 'project:id,name', 'items', 'payments']);

        if ($request->has('client_id')) {
            $query->where('client_id', $request->client_id);
        }

        if ($request->has('status') && $request->status) {
            $query->where('status', $request->status);
        }

        if ($request->has('category') && $request->category) {
            $query->where('category', $request->category);
        }

        $invoices = $query->orderBy('issue_date', 'desc')->get();
        return response()->json($invoices);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'category' => 'nullable|string|max:50',
            'invoice_number' => 'nullable|string|unique:invoices,invoice_number',
            'currency_code' => 'required|string|max:10',
            'issue_date' => 'required|date',
            'due_date' => 'required|date|after_or_equal:issue_date',
            'tax_rate' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'status' => 'required|in:draft,sent,partial,paid,overdue,cancelled',
            'payment_method' => 'nullable|string|max:50',
            'notes' => 'nullable|string',
            'time_log_ids' => 'nullable|array',
            'time_log_ids.*' => 'integer|exists:project_time_logs,id',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        $currency = Currency::where('code', $validated['currency_code'])->first();
        $currencySymbol = $currency ? $currency->symbol : '$';

        $invoiceNumber = $validated['invoice_number'] ?? 'INV-' . date('Y') . '-' . str_pad(Invoice::count() + 1, 4, '0', STR_PAD_LEFT);

        $subtotal = 0;
        foreach ($validated['items'] as $item) {
            $subtotal += round($item['quantity'] * $item['unit_price'], 2);
        }

        $taxRate = $validated['tax_rate'] ?? 0;
        $discount = $validated['discount'] ?? 0;
        $taxAmount = round(($subtotal - $discount) * ($taxRate / 100), 2);
        $total = max(0, $subtotal - $discount + $taxAmount);

        return DB::transaction(function () use ($validated, $invoiceNumber, $currencySymbol, $subtotal, $taxRate, $taxAmount, $discount, $total) {
            $invoice = Invoice::create([
                'invoice_number' => $invoiceNumber,
                'client_id' => $validated['client_id'],
                'project_id' => $validated['project_id'] ?? null,
                'category' => !empty($validated['category']) ? $validated['category'] : ($validated['project_id'] ? 'Project Development' : 'General Service'),
                'currency_code' => $validated['currency_code'],
                'currency_symbol' => $currencySymbol,
                'issue_date' => $validated['issue_date'],
                'due_date' => $validated['due_date'],
                'subtotal' => $subtotal,
                'tax_rate' => $taxRate,
                'tax_amount' => $taxAmount,
                'discount' => $discount,
                'total' => $total,
                'status' => $validated['status'],
                'payment_method' => $validated['payment_method'] ?? null,
                'paid_at' => $validated['status'] === 'paid' ? now() : null,
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($validated['items'] as $item) {
                $itemTotal = round($item['quantity'] * $item['unit_price'], 2);
                $invoice->items()->create([
                    'description' => $item['description'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'total' => $itemTotal,
                ]);
            }

            // Link any selected unbilled time logs to this invoice
            if (!empty($validated['time_log_ids'])) {
                \App\Models\ProjectTimeLog::whereIn('id', $validated['time_log_ids'])
                    ->update([
                        'invoice_id' => $invoice->id,
                        'status' => 'completed',
                        'started_at' => null,
                    ]);
            } elseif ($invoice->project_id) {
                // If linked to an hourly project without explicit time logs, update total_hours_logged
                $project = \App\Models\Project::find($invoice->project_id);
                if ($project && $project->billing_type === 'hourly') {
                    $totalHours = array_sum(array_column($validated['items'], 'quantity'));
                    $project->increment('total_hours_logged', $totalHours);
                }
            }

            $invoice->load(['client', 'project', 'items']);
            return response()->json($invoice, 201);
        });
    }

    public function show(Invoice $invoice): JsonResponse
    {
        $invoice->load(['client', 'project', 'items', 'payments']);
        return response()->json($invoice);
    }

    public function update(Request $request, Invoice $invoice): JsonResponse
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'project_id' => 'nullable|exists:projects,id',
            'category' => 'nullable|string|max:50',
            'invoice_number' => 'required|string|unique:invoices,invoice_number,' . $invoice->id,
            'currency_code' => 'required|string|max:10',
            'issue_date' => 'required|date',
            'due_date' => 'required|date|after_or_equal:issue_date',
            'tax_rate' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'status' => 'required|in:draft,sent,partial,paid,overdue,cancelled',
            'payment_method' => 'nullable|string|max:50',
            'notes' => 'nullable|string',
            'time_log_ids' => 'nullable|array',
            'time_log_ids.*' => 'integer|exists:project_time_logs,id',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        $currency = Currency::where('code', $validated['currency_code'])->first();
        $currencySymbol = $currency ? $currency->symbol : '$';

        $subtotal = 0;
        foreach ($validated['items'] as $item) {
            $subtotal += round($item['quantity'] * $item['unit_price'], 2);
        }

        $taxRate = $validated['tax_rate'] ?? 0;
        $discount = $validated['discount'] ?? 0;
        $taxAmount = round(($subtotal - $discount) * ($taxRate / 100), 2);
        $total = max(0, $subtotal - $discount + $taxAmount);

        return DB::transaction(function () use ($invoice, $validated, $currencySymbol, $subtotal, $taxRate, $taxAmount, $discount, $total) {
            $oldHours = (float) $invoice->items()->sum('quantity');

            $invoice->update([
                'client_id' => $validated['client_id'],
                'project_id' => $validated['project_id'] ?? null,
                'category' => !empty($validated['category']) ? $validated['category'] : ($validated['project_id'] ? 'Project Development' : 'General Service'),
                'invoice_number' => $validated['invoice_number'],
                'currency_code' => $validated['currency_code'],
                'currency_symbol' => $currencySymbol,
                'issue_date' => $validated['issue_date'],
                'due_date' => $validated['due_date'],
                'subtotal' => $subtotal,
                'tax_rate' => $taxRate,
                'tax_amount' => $taxAmount,
                'discount' => $discount,
                'total' => $total,
                'status' => $validated['status'],
                'payment_method' => $validated['payment_method'] ?? null,
                'paid_at' => $validated['status'] === 'paid' ? ($invoice->paid_at ?? now()) : null,
                'notes' => $validated['notes'] ?? null,
            ]);

            $invoice->items()->delete();
            foreach ($validated['items'] as $item) {
                $itemTotal = round($item['quantity'] * $item['unit_price'], 2);
                $invoice->items()->create([
                    'description' => $item['description'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'total' => $itemTotal,
                ]);
            }

            // If linked to an hourly project, adjust total_hours_logged by the delta
            if ($invoice->project_id) {
                $project = \App\Models\Project::find($invoice->project_id);
                if ($project && $project->billing_type === 'hourly') {
                    $newTotalHours = (float) array_sum(array_column($validated['items'], 'quantity'));
                    $hoursDelta = $newTotalHours - $oldHours;
                    if ($hoursDelta > 0) {
                        $project->increment('total_hours_logged', $hoursDelta);
                    } elseif ($hoursDelta < 0) {
                        $project->decrement('total_hours_logged', min((float) $project->total_hours_logged, abs($hoursDelta)));
                    }
                }
            }

            $invoice->load(['client', 'project', 'items']);
            return response()->json($invoice);
        });
    }

    public function markAsPaid(Invoice $invoice): JsonResponse
    {
        DB::transaction(function () use ($invoice) {
            $remaining = max(0, round((float) $invoice->total - (float) ($invoice->amount_paid ?? 0), 2));
            if ($remaining > 0) {
                $invoice->payments()->create([
                    'amount' => $remaining,
                    'percentage' => (float) $invoice->total > 0 ? round(($remaining / (float) $invoice->total) * 100, 2) : null,
                    'label' => $invoice->payments()->count() > 0 ? 'Final Balance Payment' : 'Full Payment',
                    'payment_date' => now()->toDateString(),
                    'payment_method' => $invoice->payment_method,
                ]);
            }

            $invoice->update([
                'amount_paid' => $invoice->total,
                'status' => 'paid',
                'paid_at' => now(),
            ]);
        });

        $invoice->load(['client', 'project', 'items', 'payments']);
        return response()->json($invoice);
    }

    public function recordPayment(Request $request, Invoice $invoice): JsonResponse
    {
        $validated = $request->validate([
            'mode' => 'nullable|in:amount,percent',
            'amount' => 'nullable|numeric|min:0.01',
            'percentage' => 'nullable|numeric|min:0.01|max:100',
            'label' => 'nullable|string|max:120',
            'payment_date' => 'nullable|date',
            'payment_method' => 'nullable|string|max:80',
            'notes' => 'nullable|string|max:255',
        ]);

        $mode = $validated['mode'] ?? (!empty($validated['percentage']) ? 'percent' : 'amount');
        $invoiceTotal = (float) $invoice->total;

        if ($mode === 'percent') {
            $pct = (float) ($validated['percentage'] ?? 0);
            if ($pct <= 0 || $pct > 100) {
                return response()->json(['message' => 'Percentage must be between 0.01 and 100.'], 422);
            }
            $payAmount = round($invoiceTotal * ($pct / 100), 2);
            $pctStored = round($pct, 2);
        } else {
            $payAmount = round((float) ($validated['amount'] ?? 0), 2);
            $pctStored = $invoiceTotal > 0 ? round(($payAmount / $invoiceTotal) * 100, 2) : null;
        }

        if ($payAmount <= 0) {
            return response()->json(['message' => 'Payment amount must be greater than 0.'], 422);
        }

        $remaining = max(0, round($invoiceTotal - (float) ($invoice->amount_paid ?? 0), 2));
        if ($payAmount > $remaining + 0.01) {
            return response()->json([
                'message' => "Payment amount ({$invoice->currency_code} {$payAmount}) exceeds remaining balance ({$invoice->currency_code} {$remaining}).",
            ], 422);
        }

        // Clamp rounding edge by 1 cent
        if ($payAmount > $remaining) {
            $payAmount = $remaining;
        }

        DB::transaction(function () use ($invoice, $payAmount, $pctStored, $validated) {
            $count = $invoice->payments()->count();
            $defaultLabel = $count === 0
                ? ($pctStored && $pctStored < 100 ? "Advance ({$pctStored}%)" : 'Payment')
                : 'Installment ' . ($count + 1);

            $invoice->payments()->create([
                'amount' => $payAmount,
                'percentage' => $pctStored,
                'label' => !empty($validated['label']) ? $validated['label'] : $defaultLabel,
                'payment_date' => $validated['payment_date'] ?? now()->toDateString(),
                'payment_method' => $validated['payment_method'] ?? $invoice->payment_method,
                'notes' => $validated['notes'] ?? null,
            ]);

            $this->syncInvoicePaymentTotals($invoice);
        });

        $invoice->load(['client', 'project', 'items', 'payments']);
        return response()->json($invoice, 201);
    }

    public function deletePayment(Invoice $invoice, InvoicePayment $payment): JsonResponse
    {
        if ((int) $payment->invoice_id !== (int) $invoice->id) {
            return response()->json(['message' => 'Payment does not belong to this invoice.'], 404);
        }

        DB::transaction(function () use ($invoice, $payment) {
            $payment->delete();
            $this->syncInvoicePaymentTotals($invoice);
        });

        $invoice->load(['client', 'project', 'items', 'payments']);
        return response()->json($invoice);
    }

    private function syncInvoicePaymentTotals(Invoice $invoice): void
    {
        $paidSum = round((float) $invoice->payments()->sum('amount'), 2);
        $total = (float) $invoice->total;

        if ($paidSum >= $total - 0.01 && $total > 0) {
            $invoice->update([
                'amount_paid' => $total,
                'status' => 'paid',
                'paid_at' => $invoice->paid_at ?? now(),
            ]);
        } elseif ($paidSum > 0) {
            $invoice->update([
                'amount_paid' => $paidSum,
                'status' => 'partial',
                'paid_at' => null,
            ]);
        } else {
            $invoice->update([
                'amount_paid' => 0,
                'status' => $invoice->status === 'paid' || $invoice->status === 'partial' ? 'sent' : $invoice->status,
                'paid_at' => null,
            ]);
        }
    }

    public function destroy(Invoice $invoice): JsonResponse
    {
        $invoice->delete();
        return response()->json(['message' => 'Invoice deleted successfully']);
    }

    public function share(Invoice $invoice): JsonResponse
    {
        if (empty($invoice->share_token)) {
            $invoice->share_token = Str::random(32);
            $invoice->save();
        }

        return response()->json([
            'share_token' => $invoice->share_token,
            'share_path' => '/shared/invoice/' . $invoice->share_token,
        ]);
    }

    public function publicShow(string $token): JsonResponse
    {
        $invoice = Invoice::with([
            'client:id,name,company_name,email,address,currency_code',
            'project:id,name',
            'items',
            'payments',
        ])->where('share_token', $token)->first();

        if (!$invoice) {
            return response()->json(['message' => 'Shared invoice not found or link expired.'], 404);
        }

        $data = $invoice->toArray();
        $data['studio'] = $this->getStudioMeta();

        return response()->json($data);
    }

    public function downloadPdf(Invoice $invoice)
    {
        $invoice->load(['client:id,name,company_name,email,address,currency_code', 'project:id,name', 'items', 'payments']);
        $studio = $this->getStudioMeta();

        $pdf = Pdf::loadView('pdf.invoice', [
            'invoice' => $invoice,
            'studio' => $studio,
        ])->setPaper('a4', 'portrait');

        $filename = preg_replace('/[^A-Za-z0-9\-_]/', '-', $invoice->invoice_number ?: 'invoice-' . $invoice->id) . '.pdf';
        return $pdf->download($filename);
    }

    public function publicDownloadPdf(string $token)
    {
        $invoice = Invoice::with([
            'client:id,name,company_name,email,address,currency_code',
            'project:id,name',
            'items',
            'payments',
        ])->where('share_token', $token)->firstOrFail();

        $studio = $this->getStudioMeta();
        $pdf = Pdf::loadView('pdf.invoice', [
            'invoice' => $invoice,
            'studio' => $studio,
        ])->setPaper('a4', 'portrait');

        $filename = preg_replace('/[^A-Za-z0-9\-_]/', '-', $invoice->invoice_number ?: 'invoice-' . $invoice->id) . '.pdf';
        return $pdf->download($filename);
    }

    private function getStudioMeta(): array
    {
        return [
            'name' => CrmSetting::get('profile_studio_name', 'Freelancer Studio'),
            'tagline' => CrmSetting::get('profile_job_title', 'Full-Stack Cloud & Software Architecture'),
            'email' => CrmSetting::get('profile_business_email', ''),
            'phone' => CrmSetting::get('profile_phone', ''),
            'address' => CrmSetting::get('profile_address', ''),
            'location' => CrmSetting::get('profile_location', ''),
            'tax_id' => CrmSetting::get('profile_tax_id', ''),
            'invoice_footer' => CrmSetting::get('profile_invoice_footer', ''),
        ];
    }
}
