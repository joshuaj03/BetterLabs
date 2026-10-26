# 🧪 BetterLab

**BetterLab** is a modern, fast, and resilient Clinical Diagnostic Laboratory Management System built for TDC Medical Laboratory to replace legacy lab software (*Lab Biz V3.6*). It provides an intuitive, keyboard-first, and network-ready platform for patient management, rapid billing, diagnostic test result entry, report generation, and operational analytics.

---

## 📌 Features & Current Status

### 1. Test Parameters & Master Data ✅
- **Atomic Parameters:** Define test parameters with test name, rates, unit of measurement, clinical department, and reference biological ranges.
- **Lab Tests & Profiles:** Group individual parameters into test batteries/panels (e.g. Sugar [FBS+PPBS], Lipid Profile, LFT, CBC) or single tests.
- **Test Classification:** Clear separation of in-house `Routine test` vs outsourced `Special test`.
- **Display Options:** `Hide TestName in Result` flag to omit parent headers when printing combined results.

### 2. Doctors Directory ✅
- Referral doctor directory with specialization and hospital affiliations.
- Protected `SELF` walk-in record for non-referred patients.

### 3. Patient Registration & Lab Billing ✅
- **Sequential Bill Numbering:** `yyyydddd` format (e.g. `20260001`), resetting to `0001` each calendar year.
- **Patient Autocomplete:** Real-time typeahead search for returning patients by name or phone number.
- **Pediatric & Geriatric Age Tracking:** Precise age entry in full words (`Years`, `Months`, `Days`) with clean popover input.
- **Flexible Invoicing:** Optional disposable syringe charge, itemized test rates, custom discounts, and net calculations.
- **Change Return Alerts:** Prominent amber/yellow-green visual banner alerting staff to return change when excess cash is received (`Give Back Change: ₹XX.XX`).
- **Panel Test Breakdown:** Automatically lists all constituent parameters under panel tests in the itemized table.
- **Edit & Cancel Workflow:** Full ability to edit saved bills prior to result entry, with audit logging and sequential cancellation safeguards.
- **Receipt Preview:** Gated preview matching official bill receipt specifications.
- **RBAC Privacy:** Rates and revenue figures are restricted to Administrator view; staff operate in privacy mode (`₹ •••`).

### 4. Lab Results Entry & Diagnostic Reports ✅
- **Department Workflow:** Dynamic department extraction, segmented observations entry, and department-level locking with unlock reasons.
- **Instance-level Customization:** Parameter values, units, and biological reference ranges are editable directly on result instances without altering master definitions.
- **Abnormal Findings Flagging:** High-contrast bold styling with abnormal indicators.
- **Urine Culture & Sensitivity:** Dynamic workflow activating antibiotic sensitivity matrix conditionally upon positive growth.
- **Diagnostic A4 Reports:** High-quality letterhead report with dual logos, patient demographics banner, 4-column test table, and doctor/technician sign-off.
- **Print Anytime:** Unrestricted re-printing of completed and locked diagnostic reports.

### 5. Bill & Result Records Management ✅
- **Server-Side Pagination:** Fast pagination across 160,000+ historical records with page sizes up to 100/page or full-page view.
- **Date & Time Sorting:** Chronological ordering (newest first) with from-to date filtering.
- **Comprehensive Search:** Full-text search by Bill #, Patient Name, Phone Number, Doctor, and Technician.

### 6. Automated Backup, Retention & Cloud Mount Sync ✅
- **Database Engine:** PostgreSQL 14 (`pg_dump` with `.sql.gz` gzip compression).
- **Dual Destination Storage:** Primary local storage path + secondary mirrored path (e.g. external USB/hard drive).
- **Automated Rolling Retention:** 30-day rolling daily backup window with automatic cleanup of intermediate snapshots.
- **Quarterly Compliance Archives:** Permanent quarterly milestone archives (Q1, Q2, Q3, Q4) synced automatically and on-command to Google Drive for Desktop mount.
- **Full Restoration Suite:** One-click restoration from BetterLab `.sql.gz` backups and legacy `.BAC` / `.bak` archives.

### 7. Reports & Operational Analytics ✅
- **5 Comprehensive Analytical Modes:**
  1. **Bill-Wise Summary:** High-level bills registry with net collection, received amount, and balance due.
  2. **Bill Details (Itemized):** Expandable constituent test items breakdown with nested sub-tables.
  3. **Test-Wise Volume & Revenue:** Breakdown by test, category (Routine/in-house vs Special/external), and clinical department.
  4. **Doctor Referral Report:** Referral patient volume, gross billed revenue, and doctor performance.
  5. **Patient-Wise History & Summary:** Longitudinal multi-visit historical testing and trend timeline for individual patients.
- **Filtering & Export:** Date range picker, quick presets (Today, Yesterday, Last 7 Days, Month to Date), department filter, test category filter. Direct print, print to PDF, and email report dispatch.

### 8. Operational Reminders & Quality Control (QC/EQAS) ✅
- **Dashboard Alert Widget:** Real-time alert notifications on dashboard for overdue and upcoming calibrations, QC submissions, and operational tasks.
- **Dedicated Management View:** Track calibration schedules, equipment maintenance, EQAS sample submissions, reagent expiration, and staff tasks.
- **Quick Status Progression:** Seamless status updates (`Pending` ➔ `In Progress` ➔ `Completed` / `Dismissed`).

### 9. Visual Print Template & Document Designer ✅
- **Configurable Printed Documents:** Visual template editor in Admin Settings allowing staff to configure printed layouts for both Lab Bill Receipts and Diagnostic Result Reports.
- **Dynamic Elements & Tokens:** Add, reposition, and customize individual text boxes, dynamic data tokens (e.g. `{{bill_no}}`, `{{patient_name}}`, `{{doctor_name}}`), static labels, and separators.
- **Paper Sizing:** Predefined A4, A5, and custom paper sizes with manual width/height inputs (mm).
- **Database Presets:** DB-backed persistence with automatic fallback to standard clinical letterheads when no custom template is active.

### 10. Responsive Adaptive UI (720p, 1080p, 1440p) ✅
- **Cross-Display Scalability:** Tailored for 13–14" laptops (720p), 15.6" laptops and 21.5–24" desktop monitors (1080p), and 24–27" large screens (1440p).
- **Zero Wasted Space:** Removed artificial max-width clamps, using `.betterlab-fluid-container` to take full advantage of wide displays.
- **Auto-Collapsible Sidebar & Burger Toggle:** Sider collapses automatically to icon-mode on compact displays, toggled anytime via header burger button.
- **Table Overflow Protection:** All primary registries and report tables feature `scroll={{ x: 'max-content' }}` ensuring smooth horizontal scrolling on small screens without overlapping columns.

### 11. Security, Concurrency, and Reliability Hardening ✅
- **Cryptographic Admin Authentication:** Zero third-party C-extension dependencies; uses pure-Python HMAC-SHA256 bearer tokens. Protects sensitive settings, filesystem browsing, and database operations behind an administrator passcode modal.
- **Strict LAN Boundary & XSS Sanitization:** Replaced open CORS with strict private LAN regex (`127.0.0.1`, `localhost`, `192.168.*`, `10.*`, `172.16-31.*`). Embedded SVG logos are parsed and sanitized via DOMParser, blocking stored XSS vectors.
- **Fail-Safe Database Connectivity:** Strict fail-fast error on startup if PostgreSQL is unreachable in production, eliminating silent database splits.
- **Concurrency-Safe Bill Counter:** Dedicated `BillCounter` model with row-level locking (`SELECT ... FOR UPDATE`) prevents sequence collision between concurrent LAN reception terminals.
- **Tender/Change Accounting:** Tracks `tendered_amount` and `change_returned` directly in the database; strictly caps `paid_amount = min(tendered, total)`, preventing revenue overstatement in reports.
- **Clinical Observation Integrity:** Deduplicates test results by `(lab_test_id, parameter_id)` pairs, preventing dropped rows when multiple billed tests share a parameter.
- **Frontend Code-Splitting:** Dynamic imports with `React.lazy` and `Suspense` reduced the initial JavaScript bundle by >60% (entry chunk down to 317 kB / 99 kB gzip).
- **Isolated In-Memory Test Harness:** Disposable in-memory SQLite database prevents test runs from modifying development or production data.

### 12. Multi-Profile Roles, Gmail-Style Profile Switcher & SQL Injection Safety ✅
- **Gmail-Style Account / Profile Switcher:** Replaced the unresponsive top-header switch with an elegant, responsive circular DP avatar in the top-right corner. Clicking opens a rich popover card to switch profiles (Administrator, Duty Staff, Lab Technician, Pathologist).
- **Frictionless vs. Protected Switching:** Open staff profiles switch immediately with zero friction; switching to protected profiles (like Administrator with passcode `tdcadmin2026`) prompts for password authentication.
- **Settings: Roles & Permissions:** Dedicated management tab in Settings allowing administrators to create custom profiles, set role codes, choose avatar accent colors, configure password requirements, and toggle granular capabilities (`can_view_financials`, `can_modify_settings`, `can_manage_backups`, `can_delete_bills`).
- **Comprehensive SQL Injection Immunity:** All database calls utilize SQLAlchemy 2.0 ORM query filtering with automatic bound parameter escaping (`:param`). Immunity tested and validated against malicious SQL payloads (`' OR '1'='1`, `'; DROP TABLE bills; --`, etc.) via automated test suite.

### 13. Clinical Pricing vs. Aggregate Revenue Visibility Policy ✅
- **Staff Workflow Transparency:** Non-admin staff and receptionists can always see the prices and rates of every individual test, constituent parameter rates, and individual bill amounts (subtotals, discounts, syringe fees, net payable, received cash, change to return, and printed patient bill receipts) to converse with patients and collect billing cash.
- **Business Intelligence Privacy:** Aggregate clinic financial summaries (clinic daily collection, monthly/yearly revenue, and the Bill-Wise Summary report) are strictly restricted to Administrators.
- **Bill-Wise Summary Restricted State:** Navigating to the Bill-Wise Summary report displays an Administrator Clearance Required lock card explaining the restriction, complete with an "Unlock with Administrator Password" button that opens the admin profile switch modal.

---

## 🛠️ Technology Stack

- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, Uvicorn
- **Database:** PostgreSQL 14 (port 5432, database `betterlabs`) with SQLite dev fallback
- **Frontend:** React 18, TypeScript, Vite, Ant Design (antd) 5.x, Dayjs
- **Testing:** Pytest (64 automated tests passing, 100% green)

---

## 🚀 Quickstart & Local Development

### 1. Prerequisites
- Python 3.14 (virtual environment located in `.venv`)
- Node.js 18+ and npm
- PostgreSQL 14 running on port 5432

### 2. Backend Setup
```bash
# Activate virtual environment
.\.venv\Scripts\activate

# Run database tests
python -m pytest backend/tests

# Start the FastAPI backend dev server (port 8000)
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```
API documentation is available at `http://localhost:8000/docs`.

### 3. Frontend Setup
```bash
cd frontend

# Install dependencies (if needed)
npm install

# Start Vite dev server (port 5173)
npm run dev

# Build / Type-check for production
npm run build
```
Web application is accessible at `http://localhost:5173`.

---

## 🌿 Git Branching Workflow
- Active development: Feature or milestone branch cut from `develop`.
- `develop`: Integration branch where milestone branches are merged and verified.
- `main`: Candidate testing and certification branch.
- `master`: Production release branch (only merged after explicit user approval).

---

## 📖 Key Documentation
- [memory.md](file:///c:/Coding/LabBiz/memory.md) — Comprehensive project memory, business rules, and technical specifications.
- [task_checklist.md](file:///c:/Coding/LabBiz/task_checklist.md) — Detailed multi-phase roadmap and feature tracking.
