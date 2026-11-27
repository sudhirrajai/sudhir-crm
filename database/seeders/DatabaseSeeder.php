<?php

namespace Database\Seeders;

use App\Models\Currency;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Admin User
        User::updateOrCreate(
            ['email' => 'admin@crm.local'],
            [
                'name' => 'Admin',
                'password' => Hash::make('password'),
            ]
        );

        // 2. Currencies - INR Base Currency for Indian Freelancer
        // Exchange rates relative to INR: 1 Foreign Unit = X INR
        $currencies = [
            ['code' => 'INR', 'symbol' => '₹', 'name' => 'Indian Rupee', 'exchange_rate' => 1.0000, 'is_default' => true],
            ['code' => 'USD', 'symbol' => '$', 'name' => 'US Dollar', 'exchange_rate' => 86.5000, 'is_default' => false],
            ['code' => 'EUR', 'symbol' => '€', 'name' => 'Euro', 'exchange_rate' => 93.2000, 'is_default' => false],
            ['code' => 'GBP', 'symbol' => '£', 'name' => 'British Pound', 'exchange_rate' => 110.0000, 'is_default' => false],
            ['code' => 'AED', 'symbol' => 'AED', 'name' => 'UAE Dirham', 'exchange_rate' => 23.5500, 'is_default' => false],
            ['code' => 'CAD', 'symbol' => 'CA$', 'name' => 'Canadian Dollar', 'exchange_rate' => 62.5000, 'is_default' => false],
            ['code' => 'AUD', 'symbol' => 'A$', 'name' => 'Australian Dollar', 'exchange_rate' => 56.2000, 'is_default' => false],
            ['code' => 'SGD', 'symbol' => 'S$', 'name' => 'Singapore Dollar', 'exchange_rate' => 64.8000, 'is_default' => false],
        ];

        foreach ($currencies as $curr) {
            Currency::updateOrCreate(['code' => $curr['code']], $curr);
        }

        // 3. Sample Server / VPS Infrastructure Nodes
        $server1 = \App\Models\Server::updateOrCreate(
            ['ip_address' => '159.69.84.110'],
            [
                'name' => 'Hetzner Cloud CX31 - Germany',
                'provider' => 'Hetzner',
                'hostname' => 'vps01.cloudnode.eu',
                'specs' => '4 vCPU / 8GB RAM / 160GB NVMe',
                'monthly_cost' => 18.00,
                'currency_code' => 'USD',
                'status' => 'running',
                'notes' => 'Primary production server for client web apps and APIs.',
            ]
        );

        $server2 = \App\Models\Server::updateOrCreate(
            ['ip_address' => '165.227.45.92'],
            [
                'name' => 'DigitalOcean NYC3 - Web & DB Node',
                'provider' => 'DigitalOcean',
                'hostname' => 'nyc-dock01.srv',
                'specs' => '2 vCPU / 4GB RAM / 80GB SSD',
                'monthly_cost' => 24.00,
                'currency_code' => 'USD',
                'status' => 'running',
                'notes' => 'Shared cPanel and staging docker containers.',
            ]
        );

        // 4. Sample Hosting Subscriptions
        $client = \App\Models\Client::first();
        if ($client) {
            \App\Models\HostingSubscription::updateOrCreate(
                ['domain_name' => 'roddytech.com'],
                [
                    'client_id' => $client->id,
                    'server_id' => $server1->id,
                    'service_name' => 'Managed Cloud VPS & Laravel Stack',
                    'server_ip' => '159.69.84.110',
                    'billing_cycle' => 'monthly',
                    'currency_code' => 'USD',
                    'client_price' => 65.00,
                    'provider_cost' => 18.00,
                    'renewal_date' => now()->addDays(4)->toDateString(), // Expiring in 4 days!
                    'status' => 'active',
                    'auto_invoice' => true,
                    'notes' => 'Includes daily offsite backups and 99.9% uptime SLA.',
                ]
            );

            // 5. Sample Documents (BRD & Project Proposal)
            $project = \App\Models\Project::first();
            \App\Models\Document::updateOrCreate(
                ['title' => 'Roddy Tech - Full-Stack Platform BRD'],
                [
                    'doc_type' => 'brd',
                    'client_id' => $client->id,
                    'project_id' => $project?->id,
                    'status' => 'approved',
                    'version' => '1.2',
                    'content' => "<h2>Roddy Tech - Full-Stack Platform BRD</h2>
<p><strong>Version:</strong> 1.2 &nbsp;|&nbsp; <strong>Status:</strong> Approved</p>
<hr />
<h3>1. Executive Summary &amp; Purpose</h3>
<p>Build a scalable freelancer and client deliverables hub with multi-currency invoicing, VPS infrastructure tracking, and automated renewal workflows.</p>

<h3>2. Business Objectives</h3>
<ul>
    <li>Automate invoice creation from hourly logs and recurring hosting plans.</li>
    <li>Provide real-time INR take-home profit calculations based on daily currency rates.</li>
    <li>Maintain high security with Sanctum token authentication and SQLite/MySQL backends.</li>
</ul>

<h3>3. Functional Requirements &amp; Architecture</h3>
<table style=\"width:100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;\">
    <thead>
        <tr style=\"background-color: #f3f4f6;\">
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Module</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Specification</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Target Deliverable</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>FR-1 Multi-Currency Hub</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Client-specific currencies (USD, EUR, GBP) converted in real time to base INR (₹)</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Live exchange rates</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>FR-2 Infrastructure Monitor</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Track VPS nodes (Hetzner, DO) and display net margin per node</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Server margin tracker</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>FR-3 Document Creator</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Word-style document creation with tables, formatting and inline images</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Rich text editor</td>
        </tr>
    </tbody>
</table>

<h3>4. Non-Functional Specifications</h3>
<ul>
    <li>P95 response times under 250ms across all endpoints.</li>
    <li>Responsive mobile &amp; desktop interface powered by Tailwind CSS.</li>
</ul>",
                ]
            );

            \App\Models\Document::updateOrCreate(
                ['title' => 'E-Commerce Cloud Migration Proposal'],
                [
                    'doc_type' => 'proposal',
                    'client_id' => $client->id,
                    'project_id' => $project?->id,
                    'status' => 'in_review',
                    'version' => '1.0',
                    'content' => "<h2>E-Commerce Cloud Migration Proposal</h2>
<p><strong>Prepared For:</strong> Roddy Tech &nbsp;|&nbsp; <strong>Commercial Scope</strong></p>
<hr />
<h3>1. Project Overview</h3>
<p>Migration of legacy shared hosting assets to dedicated Hetzner Cloud NVMe instances with Docker containerization and automated SSL.</p>

<h3>2. Scope &amp; Milestones</h3>
<table style=\"width:100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;\">
    <thead>
        <tr style=\"background-color: #f3f4f6;\">
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Milestone</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Deliverables</th>
            <th style=\"border: 1px solid #d1d5db; padding: 8px; text-align: left;\">Timeline</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Milestone 1</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Server provisioning, Nginx reverse proxy, staging DB migration</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 1</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Milestone 2</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Frontend cache tuning (Redis + Cloudflare CDN)</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 2</td>
        </tr>
        <tr>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\"><strong>Milestone 3</strong></td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">DNS cutover and 14 days zero-downtime monitoring</td>
            <td style=\"border: 1px solid #d1d5db; padding: 8px;\">Week 3</td>
        </tr>
    </tbody>
</table>

<h3>3. Commercial Investment</h3>
<ul>
    <li><strong>Total Scope:</strong> $1,200.00 USD (≈ ₹1,03,800 INR)</li>
    <li><strong>Terms:</strong> 50% Upfront deposit, 50% upon final sign-off.</li>
</ul>",
                ]
            );

            // 6. Sample Folders & Files
            $contractsFolder = \App\Models\Folder::updateOrCreate(
                ['name' => 'Signed Contracts & SOWs'],
                [
                    'client_id' => $client->id,
                    'project_id' => $project?->id,
                    'color' => '#10B981', // emerald
                ]
            );

            $specsFolder = \App\Models\Folder::updateOrCreate(
                ['name' => 'Architecture & Specs'],
                [
                    'client_id' => $client->id,
                    'project_id' => $project?->id,
                    'color' => '#6366F1', // indigo
                ]
            );

            $credentialsFolder = \App\Models\Folder::updateOrCreate(
                ['name' => 'Staging & SSH Credentials'],
                [
                    'client_id' => $client->id,
                    'project_id' => $project?->id,
                    'color' => '#F59E0B', // amber
                ]
            );
        }
    }
}
