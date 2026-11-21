<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\Currency;
use App\Models\Deal;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Create Default Freelancer User
        User::updateOrCreate(
            ['email' => 'admin@crm.local'],
            [
                'name' => 'Freelancer Pro',
                'password' => Hash::make('password'),
            ]
        );

        // 2. Currencies
        $currencies = [
            ['code' => 'USD', 'symbol' => '$', 'name' => 'US Dollar', 'exchange_rate' => 1.0000, 'is_default' => true],
            ['code' => 'EUR', 'symbol' => '€', 'name' => 'Euro', 'exchange_rate' => 0.9200, 'is_default' => false],
            ['code' => 'GBP', 'symbol' => '£', 'name' => 'British Pound', 'exchange_rate' => 0.7900, 'is_default' => false],
            ['code' => 'INR', 'symbol' => '₹', 'name' => 'Indian Rupee', 'exchange_rate' => 86.5000, 'is_default' => false],
            ['code' => 'CAD', 'symbol' => 'CA$', 'name' => 'Canadian Dollar', 'exchange_rate' => 1.3800, 'is_default' => false],
            ['code' => 'AUD', 'symbol' => 'A$', 'name' => 'Australian Dollar', 'exchange_rate' => 1.5500, 'is_default' => false],
        ];

        foreach ($currencies as $curr) {
            Currency::updateOrCreate(['code' => $curr['code']], $curr);
        }

        // 3. Clients with client-wise currency usage
        $clientsData = [
            [
                'name' => 'Sarah Jenkins',
                'company_name' => 'Acme Global Ventures',
                'email' => 'sarah@acmeglobal.com',
                'phone' => '+1 (555) 234-5678',
                'currency_code' => 'USD',
                'address' => '742 Evergreen Terrace',
                'city' => 'San Francisco',
                'country' => 'United States',
                'tax_id' => 'US-987654321',
                'payment_terms' => 'Net 30',
                'status' => 'active',
                'notes' => 'Long-term retainer client for fullstack web application development.',
            ],
            [
                'name' => 'Lukas Becker',
                'company_name' => 'Nordic Tech Innovations',
                'email' => 'lukas@nordictech.de',
                'phone' => '+49 30 123456',
                'currency_code' => 'EUR',
                'address' => 'Friedrichstraße 44',
                'city' => 'Berlin',
                'country' => 'Germany',
                'tax_id' => 'DE-123456789',
                'payment_terms' => 'Net 15',
                'status' => 'active',
                'notes' => 'Requires EU compliant reverse charge VAT invoices. Pays in EUR.',
            ],
            [
                'name' => 'Oliver Wright',
                'company_name' => 'Sterling FinTech UK',
                'email' => 'oliver@sterlingfintech.co.uk',
                'phone' => '+44 20 7946 0991',
                'currency_code' => 'GBP',
                'address' => '10 Finsbury Square',
                'city' => 'London',
                'country' => 'United Kingdom',
                'tax_id' => 'GB-999888777',
                'payment_terms' => 'Net 30',
                'status' => 'active',
                'notes' => 'Financial dashboard and compliance tooling. Billed in GBP.',
            ],
            [
                'name' => 'Aarav Patel',
                'company_name' => 'Bharat Cloud Labs',
                'email' => 'aarav@bharatcloud.in',
                'phone' => '+91 98765 43210',
                'currency_code' => 'INR',
                'address' => 'Indiranagar 100ft Road',
                'city' => 'Bengaluru',
                'country' => 'India',
                'tax_id' => '29ABCDE1234F1Z5',
                'payment_terms' => 'Due on Receipt',
                'status' => 'active',
                'notes' => 'Domestic Indian projects. GST registered. Billed in INR.',
            ],
            [
                'name' => 'Chloe Tremblay',
                'company_name' => 'Toronto Media Labs',
                'email' => 'chloe@torontomedia.ca',
                'phone' => '+1 (416) 555-0199',
                'currency_code' => 'CAD',
                'address' => '250 Yonge Street',
                'city' => 'Toronto',
                'country' => 'Canada',
                'tax_id' => 'CA-887766554',
                'payment_terms' => 'Net 15',
                'status' => 'lead',
                'notes' => 'New inbound lead for interactive video streaming platform.',
            ],
        ];

        $clients = [];
        foreach ($clientsData as $c) {
            $clients[$c['company_name']] = Client::updateOrCreate(['email' => $c['email']], $c);
        }

        // 4. Projects
        $projectsData = [
            [
                'client_id' => $clients['Acme Global Ventures']->id,
                'name' => 'SaaS Analytics & Billing Platform',
                'description' => 'Architecting and developing full-stack Laravel 13 + React SPA multi-tenant dashboard.',
                'billing_type' => 'fixed',
                'rate' => 12500.00,
                'currency_code' => 'USD',
                'budget' => 12500.00,
                'total_hours_logged' => 120,
                'status' => 'in_progress',
                'start_date' => now()->subMonths(1)->toDateString(),
                'deadline' => now()->addMonths(2)->toDateString(),
                'progress' => 65,
            ],
            [
                'client_id' => $clients['Nordic Tech Innovations']->id,
                'name' => 'Design System & Component Library',
                'description' => 'Building modular Tailwind CSS + React 19 UI component library.',
                'billing_type' => 'hourly',
                'rate' => 95.00,
                'currency_code' => 'EUR',
                'budget' => 7600.00,
                'total_hours_logged' => 48,
                'status' => 'in_progress',
                'start_date' => now()->subWeeks(3)->toDateString(),
                'deadline' => now()->addWeeks(4)->toDateString(),
                'progress' => 45,
            ],
            [
                'client_id' => $clients['Sterling FinTech UK']->id,
                'name' => 'Banking API Integration Gateway',
                'description' => 'Secure Open Banking OAuth2 and webhook event processing pipeline.',
                'billing_type' => 'fixed',
                'rate' => 8400.00,
                'currency_code' => 'GBP',
                'budget' => 8400.00,
                'total_hours_logged' => 80,
                'status' => 'review',
                'start_date' => now()->subMonths(2)->toDateString(),
                'deadline' => now()->addDays(5)->toDateString(),
                'progress' => 90,
            ],
            [
                'client_id' => $clients['Bharat Cloud Labs']->id,
                'name' => 'Mobile App Backend & Notification Service',
                'description' => 'High throughput push notification service and user management API.',
                'billing_type' => 'fixed',
                'rate' => 250000.00,
                'currency_code' => 'INR',
                'budget' => 250000.00,
                'total_hours_logged' => 160,
                'status' => 'completed',
                'start_date' => now()->subMonths(3)->toDateString(),
                'deadline' => now()->subDays(10)->toDateString(),
                'progress' => 100,
            ],
        ];

        $projects = [];
        foreach ($projectsData as $p) {
            $projects[$p['name']] = Project::create($p);
        }

        // 5. Deals / Pipelines
        $dealsData = [
            [
                'client_id' => $clients['Acme Global Ventures']->id,
                'title' => 'Phase 2 AI Automation Module',
                'value' => 8500.00,
                'currency_code' => 'USD',
                'stage' => 'negotiation',
                'probability' => 80,
                'expected_close_date' => now()->addDays(14)->toDateString(),
                'notes' => 'Client approved initial scope. Reviewing final service agreement.',
            ],
            [
                'client_id' => $clients['Nordic Tech Innovations']->id,
                'title' => 'Mobile App Migration to React Native',
                'value' => 14000.00,
                'currency_code' => 'EUR',
                'stage' => 'proposal_sent',
                'probability' => 60,
                'expected_close_date' => now()->addDays(20)->toDateString(),
                'notes' => 'Sent comprehensive architectural roadmap.',
            ],
            [
                'client_id' => $clients['Sterling FinTech UK']->id,
                'title' => 'SOC2 Security Audit Remediation',
                'value' => 6200.00,
                'currency_code' => 'GBP',
                'stage' => 'qualified',
                'probability' => 50,
                'expected_close_date' => now()->addMonths(1)->toDateString(),
                'notes' => 'Initial scoping call went great.',
            ],
            [
                'client_id' => $clients['Toronto Media Labs']->id,
                'title' => 'Video Streaming Dashboard CMS',
                'value' => 9500.00,
                'currency_code' => 'CAD',
                'stage' => 'lead',
                'probability' => 30,
                'expected_close_date' => now()->addMonths(2)->toDateString(),
                'notes' => 'Discovered via portfolio site.',
            ],
            [
                'client_id' => $clients['Bharat Cloud Labs']->id,
                'title' => 'Q4 Performance Tuning & Scaling Retainer',
                'value' => 180000.00,
                'currency_code' => 'INR',
                'stage' => 'won',
                'probability' => 100,
                'expected_close_date' => now()->subDays(5)->toDateString(),
                'notes' => 'Contract signed! Retainer active.',
            ],
        ];

        foreach ($dealsData as $d) {
            Deal::create($d);
        }

        // 6. Invoices with client-wise currency usage
        $invoicesData = [
            [
                'invoice_number' => 'INV-2026-0001',
                'client_id' => $clients['Acme Global Ventures']->id,
                'project_id' => $projects['SaaS Analytics & Billing Platform']->id,
                'currency_code' => 'USD',
                'currency_symbol' => '$',
                'issue_date' => now()->subDays(25)->toDateString(),
                'due_date' => now()->addDays(5)->toDateString(),
                'subtotal' => 6250.00,
                'tax_rate' => 0.00,
                'tax_amount' => 0.00,
                'discount' => 0.00,
                'total' => 6250.00,
                'status' => 'paid',
                'payment_method' => 'Stripe',
                'paid_at' => now()->subDays(10),
                'notes' => 'Milestone 1: Wireframing and Core API endpoints deliverable.',
                'items' => [
                    ['description' => 'Architecture & Schema Design', 'quantity' => 1, 'unit_price' => 2500.00, 'total' => 2500.00],
                    ['description' => 'Core REST API Scaffolding & Auth', 'quantity' => 1, 'unit_price' => 3750.00, 'total' => 3750.00],
                ],
            ],
            [
                'invoice_number' => 'INV-2026-0002',
                'client_id' => $clients['Nordic Tech Innovations']->id,
                'project_id' => $projects['Design System & Component Library']->id,
                'currency_code' => 'EUR',
                'currency_symbol' => '€',
                'issue_date' => now()->subDays(10)->toDateString(),
                'due_date' => now()->addDays(5)->toDateString(),
                'subtotal' => 4560.00,
                'tax_rate' => 19.00,
                'tax_amount' => 866.40,
                'discount' => 0.00,
                'total' => 5426.40,
                'status' => 'sent',
                'payment_method' => 'SEPA Bank Wire',
                'paid_at' => null,
                'notes' => 'Sprint 1 & 2 design system components delivered. Bank: DE89 3704 0044 0532 0130 00',
                'items' => [
                    ['description' => 'Frontend UI Components (Button, Form, Table, Modal)', 'quantity' => 32, 'unit_price' => 95.00, 'total' => 3040.00],
                    ['description' => 'Documentation & Storybook Integration', 'quantity' => 16, 'unit_price' => 95.00, 'total' => 1520.00],
                ],
            ],
            [
                'invoice_number' => 'INV-2026-0003',
                'client_id' => $clients['Sterling FinTech UK']->id,
                'project_id' => $projects['Banking API Integration Gateway']->id,
                'currency_code' => 'GBP',
                'currency_symbol' => '£',
                'issue_date' => now()->subDays(40)->toDateString(),
                'due_date' => now()->subDays(10)->toDateString(),
                'subtotal' => 4200.00,
                'tax_rate' => 20.00,
                'tax_amount' => 840.00,
                'discount' => 200.00,
                'total' => 4840.00,
                'status' => 'overdue',
                'payment_method' => 'BACS Transfer',
                'paid_at' => null,
                'notes' => 'Milestone 2 deliverable. Friendly reminder: this invoice is past due.',
                'items' => [
                    ['description' => 'Open Banking API Connector & Testing', 'quantity' => 1, 'unit_price' => 4200.00, 'total' => 4200.00],
                ],
            ],
            [
                'invoice_number' => 'INV-2026-0004',
                'client_id' => $clients['Bharat Cloud Labs']->id,
                'project_id' => $projects['Mobile App Backend & Notification Service']->id,
                'currency_code' => 'INR',
                'currency_symbol' => '₹',
                'issue_date' => now()->subDays(15)->toDateString(),
                'due_date' => now()->subDays(1)->toDateString(),
                'subtotal' => 250000.00,
                'tax_rate' => 18.00,
                'tax_amount' => 45000.00,
                'discount' => 0.00,
                'total' => 295000.00,
                'status' => 'paid',
                'payment_method' => 'NEFT / UPI',
                'paid_at' => now()->subDays(2),
                'notes' => 'Project completion milestone. GST invoice. Paid via NEFT.',
                'items' => [
                    ['description' => 'Complete Backend & Notification Service Release', 'quantity' => 1, 'unit_price' => 250000.00, 'total' => 250000.00],
                ],
            ],
            [
                'invoice_number' => 'INV-2026-0005',
                'client_id' => $clients['Acme Global Ventures']->id,
                'project_id' => $projects['SaaS Analytics & Billing Platform']->id,
                'currency_code' => 'USD',
                'currency_symbol' => '$',
                'issue_date' => now()->toDateString(),
                'due_date' => now()->addDays(30)->toDateString(),
                'subtotal' => 6250.00,
                'tax_rate' => 0.00,
                'tax_amount' => 0.00,
                'discount' => 0.00,
                'total' => 6250.00,
                'status' => 'draft',
                'payment_method' => 'Stripe',
                'paid_at' => null,
                'notes' => 'Final delivery and handover milestone. Pending sign-off.',
                'items' => [
                    ['description' => 'Final QA, Production Deployment & Documentation', 'quantity' => 1, 'unit_price' => 6250.00, 'total' => 6250.00],
                ],
            ],
        ];

        foreach ($invoicesData as $inv) {
            $items = $inv['items'];
            unset($inv['items']);
            $invoice = Invoice::create($inv);
            foreach ($items as $item) {
                $invoice->items()->create($item);
            }
        }
    }
}
