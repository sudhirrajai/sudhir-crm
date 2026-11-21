# Freelancer CRM — Laravel 13 & Ecme React Template

A full-featured Freelancer CRM built on **Laravel 13.43+** and the **Ecme v1.3.8 React** administrative template (`JavaScript/starter`).

---

## 🚀 Key Features

1. **Client-Wise Currency Usage**
   - Each client is assigned their preferred local currency (e.g. `USD ($)`, `EUR (€)`, `GBP (£)`, `INR (₹)`, `CAD (CA$)`, `AUD (A$)`).
   - Projects and Invoices automatically inherit the client's currency.
   - Dedicated Multi-Currency Analytics breakdown in the Dashboard and Currency Hub.

2. **Invoices Module**
   - Issue itemized freelancer invoices with dynamic line items (Description, Quantity/Hours, Rate, Line Total).
   - Real-time calculation of Subtotal, Tax Rate %, Discount, and Total Due.
   - Professional printable / PDF-friendly Invoice preview.
   - Quick one-click "Mark as Paid" action.
   - Filter by status (`Paid`, `Sent`, `Overdue`, `Draft`) and currency.

3. **Pipelines & Deals Kanban**
   - Sales pipeline tracking for freelancer inquiries:
     - `Lead` ➔ `Qualified` ➔ `Proposal Sent` ➔ `Negotiation` ➔ `Won / Signed` ➔ `Lost`
   - Deal cards display client, deal value in client currency, win probability, and close dates.
   - Interactive stage advance and regression buttons.

4. **Clients Directory**
   - Full client contact details, company name, default billing currency, payment terms (Net 15, Net 30, etc.), tax/VAT ID.
   - Real-time calculated **Lifetime Billed** and **Outstanding Pending** per client currency.

5. **Projects / Deliverables**
   - Track client projects by billing model (Fixed price vs. Hourly rate).
   - Progress % tracker with visual progress bars.
   - Target deadlines, total hours logged, and budget status.

6. **Freelancer Command Center (Dashboard)**
   - Multi-currency revenue cards (Paid totals & Pending totals per currency).
   - High-level metric statistics.
   - Pipeline deal distribution funnel.
   - Recent invoices and active deliverables.

---

## 📁 Project Architecture

```
D:\Projects\freelancer-crm\
├── app\
│   ├── Http\Controllers\Api\
│   │   ├── AuthController.php
│   │   ├── ClientController.php
│   │   ├── CurrencyController.php
│   │   ├── DashboardController.php
│   │   ├── DealController.php
│   │   ├── InvoiceController.php
│   │   └── ProjectController.php
│   └── Models\
│       ├── Client.php
│       ├── Currency.php
│       ├── Deal.php
│       ├── Invoice.php
│       ├── InvoiceItem.php
│       ├── Project.php
│       └── User.php
├── database\
│   ├── migrations\
│   ├── seeders\DatabaseSeeder.php
│   └── database.sqlite
├── frontend\              <-- Ecme v1.3.8 React starter template
│   ├── src\
│   │   ├── components\    <-- Ecme UI & Shared components
│   │   ├── configs\       <-- Navigation, Routes, App configs
│   │   ├── services\      <-- CrmService.js & ApiService.js
│   │   └── views\
│   │       ├── Home.jsx   <-- Freelancer Dashboard
│   │       └── crm\       <-- Invoices, Pipelines, Clients, Projects, Currencies
│   ├── package.json
│   └── vite.config.js
├── public\                <-- Built assets & Laravel web entry
├── routes\
│   ├── api.php            <-- 30 RESTful CRM endpoints
│   └── web.php            <-- SPA Fallback router
└── package.json           <-- Concurrently dev runner
```

---

## 🛠️ How to Run

### Step 1: Start Backend & Frontend Concurrently (Development Mode)
Open PowerShell or your terminal in the project directory:

```powershell
cd D:\Projects\freelancer-crm
npm run dev
```

This starts:
- **Laravel 13 API Backend** on `http://127.0.0.1:8000`
- **Ecme React Vite Dev Server** on `http://localhost:5173` (with instant Hot Module Replacement and `/api` proxying)

Open your browser to: **`http://localhost:5173`**

### Step 2: Running via Laravel Built-in Server (Production Build)
If you prefer running everything from Laravel on a single port:

```powershell
cd D:\Projects\freelancer-crm
php artisan serve
```
Open **`http://127.0.0.1:8000`** in your browser.

---

## 🔑 Default Test Credentials & Seed Data

The database has already been migrated and seeded with sample freelancer data across multiple currencies:

- **Admin Email**: `admin@crm.local`
- **Password**: `password`
- **Pre-seeded Clients**:
  - *Acme Global Ventures* (United States — **USD** `$`)
  - *Nordic Tech Innovations* (Germany — **EUR** `€`)
  - *Sterling FinTech UK* (United Kingdom — **GBP** `£`)
  - *Bharat Cloud Labs* (India — **INR** `₹`)
  - *Toronto Media Labs* (Canada — **CAD** `CA$`)
