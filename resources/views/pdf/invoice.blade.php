<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{ $invoice->invoice_number }}</title>
<style>
  @page {
    size: A4;
    margin: 16mm 15mm 18mm 15mm;
  }
  * { box-sizing: border-box; }
  body {
    font-family: "DejaVu Sans", sans-serif;
    font-size: 11px;
    line-height: 1.5;
    color: #111827;
    margin: 0;
    padding: 0;
  }
  table { width: 100%; border-collapse: collapse; }
  .header-table td { vertical-align: top; }
  .brand-box {
    display: inline-block;
    width: 18px;
    height: 18px;
    background: #111827;
    border-radius: 4px;
    vertical-align: middle;
    margin-right: 6px;
  }
  .studio-name {
    font-size: 16px;
    font-weight: bold;
    color: #0b0b0b;
    vertical-align: middle;
  }
  .muted { color: #6b7280; font-size: 10px; }
  .inv-title { font-size: 22px; font-weight: bold; color: #0b0b0b; margin: 0 0 2px 0; }
  .inv-num { font-size: 12px; font-weight: bold; color: #111827; margin: 0 0 6px 0; }
  .badge {
    display: inline-block;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 9.5px;
    font-weight: bold;
    text-transform: uppercase;
  }
  .badge-paid { background: #d1fae5; color: #065f46; }
  .badge-overdue { background: #fee2e2; color: #991b1b; }
  .badge-wait { background: #fef3c7; color: #92400e; }

  .divider { border: 0; border-top: 1px solid #e5e7eb; margin: 16px 0; }

  .parties-table { margin-bottom: 18px; }
  .parties-table td {
    width: 33.33%;
    vertical-align: top;
    padding-right: 12px;
    font-size: 10.5px;
  }
  .party-label {
    display: block;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    margin-bottom: 4px;
    font-weight: bold;
  }

  .items-table { margin-bottom: 18px; }
  .items-table th {
    background: #f3f4f6;
    border-top: 1px solid #d1d5db;
    border-bottom: 1px solid #d1d5db;
    padding: 8px 10px;
    text-align: left;
    font-size: 10px;
    text-transform: uppercase;
    color: #374151;
  }
  .items-table th.num, .items-table td.num { text-align: right; }
  .items-table td {
    border-bottom: 1px solid #e5e7eb;
    padding: 9px 10px;
    vertical-align: top;
  }

  .totals-wrap { width: 100%; }
  .totals-table { width: 250px; margin-left: auto; }
  .totals-table td { padding: 5px 8px; font-size: 10.5px; }
  .totals-table td.val { text-align: right; font-weight: bold; }
  .totals-table tr.grand td {
    background: #f2ff3a;
    color: #0b0b0b;
    font-size: 12px;
    font-weight: bold;
    padding: 8px 10px;
    border-top: 1px solid #d9e81c;
  }

  .footer-note {
    margin-top: 24px;
    padding-top: 12px;
    border-top: 1px solid #e5e7eb;
    font-size: 10px;
    color: #4b5563;
  }
  .page-footer {
    position: fixed;
    bottom: -10mm;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 9px;
    color: #9ca3af;
  }
</style>
</head>
<body>
  <table class="header-table">
    <tr>
      <td style="width: 60%;">
        @php
          $logoSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#111827"/><rect x="12" y="12" width="7" height="7" rx="2" fill="#f2ff3a"/></svg>';
          $logoSrc = 'data:image/svg+xml;base64,' . base64_encode($logoSvg);
        @endphp
        <table style="width: auto; margin-bottom: 6px;">
          <tr>
            <td style="vertical-align: middle; padding-right: 7px;">
              <img src="{{ $logoSrc }}" width="22" height="22" alt="Logo" style="display: block;" />
            </td>
            <td style="vertical-align: middle;">
              <span class="studio-name">{{ $studio['name'] }}</span>
            </td>
          </tr>
        </table>
        <div class="muted">
          {{ $studio['tagline'] }}<br>
          @if(!empty($studio['address']))
            {{ $studio['address'] }}<br>
          @endif
          @if(!empty($studio['email']))
            {{ $studio['email'] }}
          @endif
          @if(!empty($studio['phone']))
            {{ !empty($studio['email']) ? ' · ' : '' }}{{ $studio['phone'] }}
          @endif
          @if(!empty($studio['tax_id']))
            <br>Tax / GST ID: {{ $studio['tax_id'] }}
          @endif
        </div>
      </td>
      <td style="width: 40%; text-align: right;">
        <div class="inv-title">INVOICE</div>
        <div class="inv-num">{{ $invoice->invoice_number }}</div>
        @if($invoice->status === 'paid')
          <span class="badge badge-paid">Paid in full</span>
        @elseif($invoice->status === 'overdue')
          <span class="badge badge-overdue">Overdue · Due {{ $invoice->due_date?->format('M d, Y') }}</span>
        @else
          <span class="badge badge-wait">{{ ucfirst($invoice->status) }} · Due {{ $invoice->due_date?->format('M d, Y') }}</span>
        @endif
      </td>
    </tr>
  </table>

  <hr class="divider">

  <table class="parties-table">
    <tr>
      <td>
        <span class="party-label">Billed To</span>
        <strong>{{ $invoice->client?->company_name ?: $invoice->client?->name ?: 'Client' }}</strong><br>
        @if($invoice->client?->company_name && $invoice->client?->name && $invoice->client->company_name !== $invoice->client->name)
          {{ $invoice->client->name }}<br>
        @endif
        @if($invoice->client?->email)
          <span class="muted">{{ $invoice->client->email }}</span><br>
        @endif
        @if(!empty($invoice->client?->address))
          {{ $invoice->client->address }}
        @endif
      </td>
      <td>
        <span class="party-label">Invoice Details</span>
        Issued: {{ $invoice->issue_date?->format('M d, Y') ?? '-' }}<br>
        Due: {{ $invoice->due_date?->format('M d, Y') ?? '-' }}<br>
        Category: {{ $invoice->category ?: 'Professional Deliverables' }}<br>
        {{ $invoice->project ? 'Project: ' . $invoice->project->name : 'Billing: Direct Contract' }}
      </td>
      <td>
        <span class="party-label">Pay To / Remittance</span>
        <strong>{{ $studio['name'] }}</strong><br>
        Currency: {{ $invoice->currency_code }}<br>
        Reference: {{ $invoice->invoice_number }}
      </td>
    </tr>
  </table>

  <table class="items-table">
    <thead>
      <tr>
        <th style="width: 52%;">Description</th>
        <th class="num" style="width: 14%;">Qty</th>
        <th class="num" style="width: 17%;">Rate</th>
        <th class="num" style="width: 17%;">Amount</th>
      </tr>
    </thead>
    <tbody>
      @forelse($invoice->items as $item)
        <tr>
          <td><strong>{{ $item->description }}</strong></td>
          <td class="num">{{ number_format((float)$item->quantity, 2) }}</td>
          <td class="num">{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$item->unit_price, 2) }}</td>
          <td class="num"><strong>{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$item->total, 2) }}</strong></td>
        </tr>
      @empty
        <tr>
          <td><strong>{{ $invoice->category ?: 'Professional Development Deliverables' }}</strong></td>
          <td class="num">1.00</td>
          <td class="num">{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->total, 2) }}</td>
          <td class="num"><strong>{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->total, 2) }}</strong></td>
        </tr>
      @endforelse
    </tbody>
  </table>

  <div class="totals-wrap">
    <table class="totals-table">
      <tr>
        <td class="muted">Subtotal</td>
        <td class="val">{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)($invoice->subtotal ?: $invoice->total), 2) }}</td>
      </tr>
      @if((float)$invoice->tax_rate > 0)
        <tr>
          <td class="muted">Tax ({{ $invoice->tax_rate }}%)</td>
          <td class="val">{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->tax_amount, 2) }}</td>
        </tr>
      @endif
      @if((float)$invoice->discount > 0)
        <tr>
          <td class="muted">Discount</td>
          <td class="val">-{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->discount, 2) }}</td>
        </tr>
      @endif
      @if((float)($invoice->amount_paid ?? 0) > 0)
        <tr>
          <td class="muted">Total Billed</td>
          <td class="val">{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->total, 2) }} {{ $invoice->currency_code }}</td>
        </tr>
        <tr>
          <td class="muted">Amount Paid</td>
          <td class="val">-{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$invoice->amount_paid, 2) }} {{ $invoice->currency_code }}</td>
        </tr>
      @endif
      @php
        $balanceDue = max(0, (float)$invoice->total - (float)($invoice->amount_paid ?? 0));
      @endphp
      <tr class="grand">
        <td>{{ $invoice->status === 'paid' ? 'Total Paid' : 'Balance Due' }}</td>
        <td class="val">{{ $invoice->currency_symbol ?: '$' }}{{ number_format($invoice->status === 'paid' ? (float)$invoice->total : $balanceDue, 2) }} {{ $invoice->currency_code }}</td>
      </tr>
    </table>
  </div>

  @if($invoice->payments && $invoice->payments->count() > 0)
    <div style="margin-top: 18px;">
      <div class="meta-label" style="margin-bottom: 6px;">Installment &amp; Payment History</div>
      <table class="items">
        <thead>
          <tr>
            <th style="text-align: left;">Date</th>
            <th style="text-align: left;">Installment</th>
            <th style="text-align: left;">Method</th>
            <th class="num" style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          @foreach($invoice->payments as $p)
            <tr>
              <td>{{ \Carbon\Carbon::parse($p->payment_date)->format('M d, Y') }}</td>
              <td>
                <strong>{{ $p->label ?: 'Payment' }}</strong>
                @if($p->percentage) ({{ number_format((float)$p->percentage, 2) }}%) @endif
              </td>
              <td>{{ $p->payment_method ?: '-' }}</td>
              <td class="num"><strong>{{ $invoice->currency_symbol ?: '$' }}{{ number_format((float)$p->amount, 2) }} {{ $invoice->currency_code }}</strong></td>
            </tr>
          @endforeach
        </tbody>
      </table>
    </div>
  @endif

  <div class="footer-note">
    {{ $invoice->notes ?: $studio['invoice_footer'] ?: 'Payment within agreed terms. Thank you for your business.' }}
  </div>

  <script type="text/php">
    if (isset($pdf)) {
      $pdf->page_script('
        $font = $fontMetrics->get_font("DejaVu Sans", "normal");
        $size = 8.5;
        $pageText = "Page " . $PAGE_NUM . " of " . $PAGE_COUNT;
        $width = $fontMetrics->get_text_width($pageText, $font, $size);
        $pdf->text(($pdf->get_width() - $width) / 2, $pdf->get_height() - 28, $pageText, $font, $size, array(0.42, 0.45, 0.5));
      ');
    }
  </script>
</body>
</html>
