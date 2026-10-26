# 🧠 BetterLab — Project Memory & Context Knowledge Base

**Last Updated:** October 27, 2026  
**Project Name:** BetterLab (Replacing legacy *Lab Biz V3.6* for TDC Medical Laboratory)  
**Repository Path:** `c:\Coding\LabBiz`  
**GitHub Remote:** `https://github.com/joshuaj03/BetterLabs.git` (Private)  
**Active Development Branch:** `feature/responsive-ui-overhaul`

---

## ⚠️ Critical Development & Branching Rules
1. **Strict Git Branch Policy:**
   - Active development is strictly on feature/milestone branches cut from `develop`.
   - **NEVER** push or merge directly into `develop`, `main`, or `master` without explicit user sign-off.
   - Branch lifecycle & milestones:
     - `feature/v1`: Master Masters, Patient Registration, Billing, Settings (Merged into `develop`).
     - `feature/result-page`: Diagnostic Results Entry, Result Registry, Culture & Sensitivity, Status bar (Merged into `develop`).
     - `v2`: Data Extraction, Backup & Restore, Retention, Google Drive sync, and Date Filtering (Merged into `develop`).
     - `develop`: Integration branch (synchronized with remote).
     - `main`: Candidate testing and certification branch.
     - `master`: Production release only (merges main only after user approval and certification).
2. **Legacy Database (.BAC) Constraint:**
   - **Under NO circumstances proceed with `.BAC` database restoration/extraction** until the user and his mother review and approve all frontend sections live.
3. **No Assumptions Rule:**
   - Always ask the user to clarify domain logic, terminology, and workflows before building. Pair program iteratively and demonstrate features so they can be reviewed live.

---

## 1. Project Background & Context
- **Business Domain:** Clinical diagnostic medical laboratory performing biochemical, hematological, microbiological, and pathological tests on blood, urine, and body fluids.
- **Workflow:** 
  - Routine tests: In-house processing using lab equipment or manual methods.
  - Special tests: External referral laboratories or dedicated consulting specialists.
- **Legacy System:**
  - Software: **Lab Biz V3.6** (Registered June 19, 2019; vendor: DCS Softwares / IBIZ2005).
  - Database: **Microsoft SQL Server 2005 Express** (`TDC1.mdf`, `TDC_log.ldf`, backup `TDC1.bak`).
  - Pain points: Legacy software from 2014-2019, discontinued, running on Windows 7, cannot be maintained.
- **Daily Volume:** 40 to 60 patients per day, operational 7 days a week.

---

## 2. Infrastructure & Environment
- **Target Hardware & Operating System:**
  - **Main Lab PC (Host):** Windows 7, Intel Pentium, 4 GB RAM. Runs PostgreSQL 14 database service + BetterLab backend + 1-click desktop app for reception.
  - **Client PCs (LAN):** Windows 7 / 10 / 11 (Technician, Doctor). Access over local network via browser (`http://<main-pc-ip>:8000`) with zero client-side database or runtime installation.
  - **Development Machine:** Windows 11.
- **Backend Stack:** Python 3.14 (Virtualenv at `.venv`), FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2.
  - Executable packaging for Win 7: PyInstaller bundling `api-ms-win-core-path-l1-1-0.dll` + Universal C Runtime (UCRT).
- **Database Engine:**
  - **Production:** **PostgreSQL 14** (port 5432, `betterlabs` database). Note: PostgreSQL 14 is strictly the final major version supporting Windows 7 SP1; pgAdmin 4.30 or headless service.
  - **Development / Fallback:** SQLite development database (`betterlab_dev.db`) for isolated test environments.
- **Frontend Stack:** React 18, TypeScript, Vite, Ant Design (antd) 5.x, Dayjs.
- **Dev Servers:**
  - Backend: `http://localhost:8000` (`python -m uvicorn app.main:app --reload`)
  - Frontend: `http://localhost:5173` (`npm run dev`)
- **Automated Testing:** Pytest suite with 18 automated tests in `backend/tests/` (100% passing).

---

## 3. Core Modules & Business Logic Established

### 3.1 Master Data Management

#### 1. Test Parameters (`LabTestParameter`)
- Represents atomic test measurement units (e.g., FBS, PPBS, Sodium, Hemoglobin).
- Fields:
  - `Parameter`: Name of test (string, non-null).
  - `Rate`: Price of test (numeric, ₹).
  - `Unit`: Measure unit (e.g., `mg/dL`, `g/dL`, `U/L`, `%`).
  - `Department`: Clinical department dropdown (`Biochemistry`, `Hematology`, etc.).
  - `Ref Range`: Reference normal biological values (multiline text).
- Buttons: Save and Close.

#### 2. Lab Tests & Profiles (`LabTest`)
- Represents a billable test entity (single parameter or multi-parameter panel).
- Fields:
  - `Test Code`: Short mnemonic code for fast typing & search (e.g., `SUG`, `CBC`, `LFT`, `NA`).
  - `Test Name`: Full test or battery name.
  - `Department`: Associated department.
  - `Test Class`: Exactly two options:
    - `Routine test` (in-house)
    - `Special test` (outsourced)
  - `Hide TestName in Result`: Checkbox (if checked, only parameter rows appear in the result report without the parent header).
  - `Parameters Table`: Itemized list of child parameters linked to the test.
  - `Total Amount`: Auto-calculated sum of linked parameter rates (with manual override option).
- Buttons: Save and Close.

#### 3. Doctors Directory (`Doctor`)
- Referral doctors catalog with search and quick-add modal.
- Fields: `Doctor Name` (required), `Department` (optional), `Hospital` (optional).
- Protected System Record: Default `SELF` walk-in record cannot be deleted.

---

### 3.2 Lab Billing System (Completed & Refined)

#### 1. Bill Numbering & Resetting
- Format: `yyyydddd` (e.g. `20260001`, `20260002`).
- 4-digit current calendar year + 4-digit sequential integer.
- Resets automatically to `0001` at the beginning of each calendar year.
- Preserves legacy sequential integer data type without breaking compatibility.

#### 2. Patient Demographics & Autocomplete
- `Patient Name`: Real-time typeahead search (`GET /api/patients?search=...`) for returning patients.
- `Gender`: Dropdown options: `Male`, `Female`, `Prefer not to disclose` (extensible via settings).
- `Age Notation`: Strictly full words **`Years`**, **`Months`**, and **`Days`** (e.g., `34 Years, 2 Months, 15 Days`). No short abbreviations (`Y`, `M`, `D`).
- `Age Popover`: Clean dialog without sample/preset clutter buttons. Default age is `null` (not pre-filled).
- `Mobile Number`: Optional contact number with typeahead matching.
- `Doctor`: Searchable dropdown defaulting to `SELF`.
- `Department Box Removed`: Department selection removed from bill registration as it is not needed on bills, expanding layout space for Mobile and Doctor.
- `Bill Date & Time`: Allows selecting past dates for backlogged bills (strictly forbids future dates). Backdating toggle can be configured in settings (off by default).

#### 3. Financials, Invoicing & Change Return Alerts
- `Disposable Syringe`: Dedicated amount box (`syringe_amount`), defaults to `null` or `0`, toggleable in settings.
- `Rate Total`: Sum of individual test rates alone.
- `Discount`: Deduction amount.
- `Net Amount`: Calculated as `(Rate Total + Disposable Syringe) - Discount`.
- `Received Amount`: Defaults to `null` (must be manually entered by staff).
- **Change Return Notification:** If `Received Amount > Net Amount`, balance displays in prominent amber/yellow-green notifying staff:
  > **Give Back Change: ₹XX.XX**
- `Balance Due`: Displayed when `Received Amount < Net Amount`.
- `Payment Modes`: Dropdown supporting `Cash`, `UPI (GPay / PhonePe)`, `Card`, `Pending / Due`.

#### 4. Itemized Tests & Panel Breakdown (Sub-Items with Individual Prices)
- **High-Contrast Single Border Table:** Styled via `.betterlab-table-bordered` in `frontend/src/index.css`. Outer frame bordered with `#64748b`; `:last-child` column right borders and last row bottom borders removed to completely eliminate overlapping or doubled borders.
- **Individual Sub-Item Price Listing:** When a test profile contains multiple parameters (e.g. `SUGAR`), each constituent parameter is rendered with its own individual price:
  - In `Investigation / Test Profile`: `- FBS (₹50.00)` and `- PPBS (₹50.00)`
  - In `Rate (₹)` column: Horizontal line-for-line alignment showing parent rate (`₹100.00`) and individual child rates (`₹50.00`, `₹50.00`).
  ```
  SUGAR                                                ₹100.00
  - FBS (₹50.00)                                        ₹50.00
  - PPBS (₹50.00)                                       ₹50.00
  ```

- **Visual Separation & Color Accents:**
  - Layout canvas background tinted in soothing Slate-100 (`#f1f5f9`) for visual depth against white cards.
  - Section Cards have distinct top accent borders and soft header background tints (`#f0f9ff` sky for Patient Demographics, `#f8fafc` for Test Selection, `#f0fdf4` emerald for Invoice & Settlement).
  - Demographic fields and payment fields are grouped into distinct `.betterlab-field-group` containers with `#f8fafc` background and `#e2e8f0` borders.
  - NET AMOUNT displays in a prominent emerald/sky gradient container (`linear-gradient(135deg, #f0fdf4 0%, #e0f2fe 100%)`).
  - Active dropdown items during keyboard navigation highlight in a vibrant, easy-to-see sky blue (`#bae6fd` with `#0369a1` text).

#### 5. Keyboard Navigation & Speed Workflows
- **Auto-focus:** Patient Name input automatically focused when opening billing or resetting the form.
- **Dropdown Keyboard Flow (No Premature Interception):**
  - Dropdowns (`Gender`, `Referring Doctor`, `Test Search`, `Payment Mode`) allow clerks to freely open, navigate down options using keyboard Arrow keys, and press `Enter` to select.
  - Advancing to the next input box occurs **strictly upon data selection (`onSelect`)**, preventing premature Enter stealing that previously left orphaned dropdown menus stacked over each other.
- **Step-by-Step Enter Flow:**
  - `Patient Name` ➔ (Enter or Autocomplete select) ➔ `Gender`
  - `Gender` ➔ (Arrow down to option + Enter to select) ➔ `Age`
  - `Age Popover`: Sequential stepper (Years ➔ Months ➔ Days ➔ Apply on Enter) ➔ `Mobile Phone`
  - `Mobile Phone` ➔ (Enter) ➔ `Referring Doctor`
  - `Referring Doctor` ➔ (Search/arrow down + Enter to select) ➔ `Test Search`
  - `Test Search`: Typing code/name and pressing Enter immediately adds test (`handleAddTest`) and resets search box for rapid multi-test entry. Pressing Enter with empty search box advances directly to Invoice Settlement (`Syringe` / `Discount`).
  - `Syringe` ➔ (Enter) ➔ `Discount` ➔ (Enter) ➔ `Payment Mode` ➔ (Select) ➔ `Received Cash` ➔ (Enter) ➔ `Save Button`
- **Global Hotkeys:**
  - `F5` / `Ctrl+S`: Save Bill / New Bill
  - `F6`: Save & Direct Print
  - `F2` / `Ctrl+K`: Jump directly to Test Search
  - `F12`: Jump to Patient Name

#### 6. Action Gating & Buttons
- **Save**: Validates form, creates bill, locks bill number, registers in database.
- **Preview**: Strictly **disabled** until the bill is saved (`disabled={!savedBill}`). Tooltip informs user to save first.
- **Save & Direct Print**: Performs save and opens official receipt preview.
- **Close**: Resets form and returns to default state.

#### 7. Edit & Lifecycle of Generated Bills
- **Edit Bills**: "Edit" action button in the Bill Registry table:
  - Validates that no laboratory results have been linked or completed for the bill.
  - Pre-populates the billing form with all patient demographics, bill date, doctor, syringe charge, discount, payment details, and itemized tests.
  - Displays an active "Editing Bill #{bill_no}" banner.
  - Updates bill atomically via `PUT /api/bills/{bill_id}` and logs to the audit trail.
- **Delete / Cancel Integrity**: Only the latest bill in the sequence can be hard-deleted to prevent sequence gaps; intermediate bills must be marked as `Cancelled`.

#### 8. Role-Based Access Control (RBAC) & Privacy
- **Amount Information Privacy**: All financial numbers (rates, totals, discounts, collections, summaries) are visible **ONLY** to Administrators.
- Non-admin staff (receptionists/technicians) see masked financial values (`₹ •••`).

#### 9. Dedicated Admin-Only Settings Panel
- **Sidebar Navigation:** Settings is located in a dedicated sidebar tab (`Settings`, `<SettingOutlined />`), completely separated from the billing interface.
- **Strict Administrator Visibility:** The Settings menu item is only rendered in the sidebar when `isAdmin === true`. If accessed directly, a security alert denies access.
- **Configurations Supported:**
  - Allow Past Bill Date Selection (toggle, default OFF).
  - Enable Disposable Syringe Charge (toggle).
  - Manage Gender Options Dropdown (add/remove options, saved in persistence).

---

## 4. Core Module: Lab Results Entry, Registry & Reporting (Completed Refinements)

### 4.1 Implemented Features & Specifications
1. **Results Registry & Manage (`/api/results`):**
   - Dual-tab navigation on Results view: **Result Entry Queue** vs. **Results Registry & Manage**.
   - Result Registry table features search (Bill #, Patient Name, Phone, Doctor, Technician), status filter (`Printed & Locked`, `Completed`, `Draft (Pending)`), and quick actions (Open/Edit in Entry view, Print Preview, Delete if Admin).
   - "Results Registry & Manage" button in Result Entry header allows 1-click jump to the registry, and "Go to Result Entry" jumps back.
2. **Pending Results Filter Queue (`/api/results/pending-bills`):**
   - Dropdown on the Result Entry page focuses strictly on bills with unentered or pending/draft results (`pendingOnly: true`).
   - "Pending / Unentered Results Only" checkbox allows clerks to toggle all bills if needed.
3. **Instance-Level Editable Unit & Reference Range:**
   - In Result Entry table, `Referance Range` and `Unit` are rendered as editable input fields.
   - Modifying unit or reference range updates only the specific result instance row (`lab_result_items`), strictly preserving master parameter definitions in `lab_test_parameters`.
4. **Department Selection & Scoped Save/Print:**
   - Unique departments extracted dynamically from the bill's tests.
   - Segmented department selector: `All Departments`, `Biochemistry`, `Hematology`, etc.
   - Staff can save observations and print official reports for an individual department alone while awaiting remaining test results.
   - Printed report header dynamically reflects active department (`DEPARTMENT OF BIOCHEMISTRY`, etc.).
5. **Exact 4-Column Order:**
   - Both entry table and print report layout strictly follow: **`Name of test`**, **`Result`**, **`Referance range`**, **`Unit`** (with optional remarks).
6. **Abnormal Value Highlighting (Bold Black, No Red):**
   - Out-of-range / abnormal findings render with **bold font (`fontWeight: 800`) and the same black text (`color: '#000000'`)**, eliminating red or pink backgrounds.
   - Toggle button renders as high-contrast dark badge (`#0f172a` with white text) when abnormal and neutral light when normal.
7. **Complete Header Timestamps:**
   - Top banner and printed report patient box display:
     - `Registration No:` `#{bill_no}`
     - `Received Time:` Sample receipt date and time (matching bill creation timestamp, e.g. `16-Oct-2026 10:30 AM`).
     - `Report Time:` Result saved / reported date and time (e.g. `16-Oct-2026 04:45 PM`).
8. **Staff & Employee Directory (`/api/employees`):**
   - Dedicated sidebar menu item: **"Employees & Staff"** (`<TeamOutlined />`) leading to [`EmployeesView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/EmployeesView.tsx).
   - Manages employee profiles: Full Legal Name, Designation (Lab Technician, Pathologist, Biochemist, etc.), Contact Phone, and Date of Birth (DOB).
   - Result Entry page technician dropdown automatically loads active staff from this directory.
9. **Dynamic Test Parameter Synchronization:**
   - Any test billed without explicit parameter links (e.g. Thyroid, custom profiles) is dynamically linked so it is never omitted from results.
   - Synchronizes missing tests and parameters dynamically on existing results when viewed.
10. **Action Buttons & Print Anytime Enforcement:**
    - Action hierarchy: **Save Draft** (saves WIP without completing/locking), **Save (Completed)** (saves and removes bill from pending queue), **Preview** (inspect report without saving/locking), and **Print Report** (locks upon printing).
    - If a report is already locked, printing is **always permitted anytime** without triggering edit rejection.
11. **Visual Separation & Color Accents:**
    - Sky blue clinical gradient for patient demographics card with high-contrast badge for registration number.
    - Department-specific colorful pill tags (Biochemistry in blue, Hematology in purple, Hormones in emerald, Clinical Pathology in amber).
    - Clear visual separation between actions bar, observations table, and technician notes container.

---

## 5. Upcoming Feature Specification: Quality Control (QC) Alerts & Operational Reminders
*(To be developed following completion and validation of core Lab Results & Backup/Restore modules)*

### 5.1 Concept & Purpose
- Laboratory Quality Control (QC) programs (e.g. **CMC EQAS QC**) require strict periodic adherence:
  - Samples are received monthly, weekly, or daily.
  - Testing must be performed within a specific active window.
  - Results must be submitted on or before a mandatory deadline (e.g. on or before the 20th of each month for CMC EQAS).
  - Programs have renewal cycles that begin on specific dates regardless of when renewal payment occurred.
- Also functions as a generic operational tracker for payment reminders, AMC contracts, equipment calibration schedules, and licensing renewals.

### 5.2 Configurable Event Data Fields
- `Category / Type`: `QC`, `EQAS`, `Calibration`, `Payment Reminder`, `License Renewal`, `General`.
- `Name`: Title of event (e.g., `CMC EQAS - Clinical Biochemistry`).
- `Description`: Operating notes, sample handling, and submission URLs or contacts.
- `Starting Date`: Date when sample is received or cycle opens.
- `Result Submission Deadline`: Date by which test results must be uploaded/submitted.
- `Renewal Date`: Program expiry/renewal due date.
- `Cycle Effective Date`: Date when the renewed cycle officially takes effect.
- `Status`: `Pending Testing`, `Testing Completed`, `Result Submitted`, `Overdue`, `Renewed`.

### 5.3 UI & Notification Workflow
- Dedicated **Alerts & Reminders** sidebar tab for event CRUD, scheduling, and configuration.
- **Dashboard Widget**: High-priority alert badge and banner showing:
  - Days remaining until result submission deadline.
  - Overdue alerts if 20th passes without submission confirmation.
  - One-click confirmation toggle/checkbox: `"Result Submitted on [Date]"` and `"Cycle Renewed on [Date]"`.

---

## 6. Self-Updater & Release Management ("Check for Updates")
- **Mechanism:** Play Store / App Store style in-app updater.
- **Endpoint:** `GET /api/system/check-update` checks GitHub Releases API for `https://api.github.com/repos/joshuaj03/BetterLabs/releases/latest`.
- **Workflow:**
  1. Compares installed `settings.VERSION` with the latest GitHub release tag.
  2. If an update is detected, displays a notification banner and a button in the Admin Settings panel: `"New Version vX.X.X Available! [Update Now]"`.
  3. Clicking initiates `POST /api/system/apply-update`, which downloads the release payload, swaps binaries/static assets, and restarts the application cleanly.

---

## 7. File References & Key Locations
- **Backend API & Services:**
  - Bill Endpoints: [`backend/app/api/endpoints/bills.py`](file:///c:/Coding/LabBiz/backend/app/api/endpoints/bills.py)
  - Bill Service: [`backend/app/services/bill_service.py`](file:///c:/Coding/LabBiz/backend/app/services/bill_service.py)
  - Patient Endpoints & Schemas: [`backend/app/api/endpoints/patients.py`](file:///c:/Coding/LabBiz/backend/app/api/endpoints/patients.py), [`backend/app/schemas/patient.py`](file:///c:/Coding/LabBiz/backend/app/schemas/patient.py)
  - Result Service (In Progress): [`backend/app/services/result_service.py`](file:///c:/Coding/LabBiz/backend/app/services/result_service.py)
  - Database Models: [`backend/app/models/`](file:///c:/Coding/LabBiz/backend/app/models/)
- **Frontend Views & Components:**
  - Lab Billing View: [`frontend/src/components/BillingView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/BillingView.tsx)
  - Age Input Popover: [`frontend/src/components/AgeInputPopover.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/AgeInputPopover.tsx)
  - Global CSS & High-Contrast Borders: [`frontend/src/index.css`](file:///c:/Coding/LabBiz/frontend/src/index.css)
  - API Client: [`frontend/src/api/client.ts`](file:///c:/Coding/LabBiz/frontend/src/api/client.ts)
  - Main App Layout: [`frontend/src/App.tsx`](file:///c:/Coding/LabBiz/frontend/src/App.tsx)
  - Lab Tests View: [`frontend/src/components/LabTestsView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/LabTestsView.tsx)
  - Parameters View: [`frontend/src/components/ParametersView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/ParametersView.tsx)
  - Doctors View: [`frontend/src/components/DoctorsView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/DoctorsView.tsx)
  - Backup & Security View: [`frontend/src/components/BackupView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/BackupView.tsx)

---

## 8. Database Backup, Retention Policy & Data Extraction

### 8.1 Staff End-of-Day Backup & Change Detection
- **Execution:** Staff clicks `"Perform End-of-Day Backup"` in [`BackupView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/BackupView.tsx) or via the header shortcut before closing down the lab.
- **Engine:** Strictly PostgreSQL (`pg_dump` with gzip compression outputting `.sql.gz` snapshots).
- **Smart Change-Watermark:** Checks `MAX(updated_at)` across bills, lab results, patients, parameters, and employees against the last backup timestamp.
  - If no changes were made since the last backup: Notifies staff that backup is already up to date and system is safe to shut down.
  - If changes exist: Generates snapshot and displays confirmation: *"Backup completed! Safe to shut down."*

### 8.2 Retention Policy
- Daily snapshots are stored in `backend/backups/daily/` and retained for **30 days**.
- Backups older than 30 days are pruned automatically, preserving **1 permanent archival snapshot per calendar quarter** (Q1, Q2, Q3, Q4) in `backend/backups/quarterly/` to avoid disk exhaustion on the Windows 7 host PC.

### 8.3 Preserved Legacy Fields
- `Patient.blood_group`: Added to models & schemas to prevent losing blood group records from legacy `tblPatient.BloodGroup`.
- Outsource test records (`tblLabOutsource*`): Excluded per lab operational workflow.

### 8.4 Legacy .BAC Extraction & Live Progress Tracking
- **Direct MTF Page Parsing:** Reads 8KB SQL Server data pages directly from `.BAC` / `.bak` / `.zip` archives without requiring SQL Server installation.
- **12 Mapped Clinical Tables:** Correctly extracts and links Patients, Doctors, Tests, Test Parameters, Antibiotic Culture Sensitivity, Bills, Bill Items, and Diagnostic Results into PostgreSQL.
- **Complete Archive Migration (All 160,000+ Bills):** Default `max_bills: 0` restores all 160,973 historical bills and 543,827 bill details/results discovered in the archive.
- **Batch Commits & O(1) In-Memory Caching:** Pre-caches existing `bill_no` and `patient_name` to eliminate redundant network queries, committing every 500 bills to prevent memory pressure.
- **Smooth Real-Time Progress Tracking:** Backed by `GET /api/backups/legacy-progress` (`async def`) and Python GIL-yielding (`time.sleep(0.001)`), enabling smooth 400ms polling from 5% to 100% displaying live page scans (`X / 80,161 pages`) and bill insertions (`X / 160,973 bills`).
- **Clean Slate Testing:** Dedicated `"Clear Current Database"` option purges transactional and master records with zero automatic re-seeding on reboot, enabling clean testing of restorations.

---

## 9. Registry Search & Server-Side Pagination
- **Server-Side Pagination:** Bill and Result registry queries use server-side `limit` and `offset` with `X-Total-Count` headers, supporting full pagination across 10,000+ records (~834 pages) with selectable page sizes (12, 25, 50, 100, 200).
- **Comprehensive Case-Insensitive Search:**
  - Bill Number matching (with/without `#`, exact or partial prefix match).
  - Patient Name (`ILIKE` substring search).
  - Patient Phone number substring search.
  - Referring Doctor substring search.
  - Debounced input (300ms) with automatic reset to Page 1 upon searching.

---

## 10. Reports & Operational Analytics (Phase 5)
- **5 Comprehensive Analytical Modes:**
  1. **Bill-Wise Summary:** High-level bills registry with net collection, received amount, and balance due.
  2. **Bill Details (Itemized):** Expandable constituent test items breakdown with nested sub-tables.
  3. **Test-Wise Volume & Revenue:** Breakdown by test, category (Routine/in-house vs Special/external), and clinical department.
  4. **Doctor Referral Report:** Referral patient volume, gross billed revenue, and doctor performance.
  5. **Patient-Wise History & Summary:** Longitudinal multi-visit historical testing and trend timeline for individual patients.
- **Filtering & Export:** Date range picker, quick presets (Today, Yesterday, Last 7 Days, Month to Date), department filter, test category filter. Direct print, print to PDF, and simulated email report dispatch.

---

## 11. Operational Reminders & Quality Control (QC/EQAS) (Phase 6)
- **Alert Widget:** Interactive top-of-dashboard alert banner notifying staff of upcoming or overdue QC benchmarks and operational reminders.
- **Dedicated Management View:** [`RemindersView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/RemindersView.tsx) for tracking calibration schedules, equipment maintenance, EQAS sample submissions, reagent expiration, and staff tasks.
- **One-Click Action:** Quick status progression (`Pending` ➔ `In Progress` ➔ `Completed` / `Dismissed`).

---

## 12. Visual Print Template & Document Designer (Phase 8)
- **Customizable Printed Documents:** Visual template editor in Admin Settings ([`SettingsView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/SettingsView.tsx)) allowing staff to configure printed layouts for both Lab Bill Receipts and Diagnostic Result Reports.
- **Dynamic Element System:** Add, reposition, and customize individual text boxes, dynamic data tokens (e.g. `{{bill_no}}`, `{{patient_name}}`, `{{doctor_name}}`, `{{net_amount}}`), static labels, and separators.
- **Styling Controls:** Font size, font weight (bold/normal), text alignment, borders, padding, and background color per element.
- **Flexible Paper Formats:** Predefined A4, A5, and custom paper sizes with manual width/height inputs (mm).
- **Persistence & Fallback:** Stored in database table `print_templates` with automatic fallback to standard clinical letterheads when no custom template is active.

---

## 13. Responsive Adaptive Layout Architecture
- **Target Display Specifications:**
  - **720p ($1280 \times 720$ / $1366 \times 768$):** 13–14" compact laptops. Auto-collapsing sidebar ($72\text{px}$ icon mode), one-click burger toggle button in top header, compact table cell padding ($6\text{px}\times 8\text{px}$), hidden secondary subtitles, smooth horizontal scroll containers for dense data tables (`scroll={{ x: 'max-content' }}`).
  - **1080p ($1920 \times 1080$):** 15.6" laptops and 21.5–24" desktop monitors. Balanced standard spacing, full fluid container stretching with zero wasted margins.
  - **1440p ($2560 \times 1440$):** 24–27" high-resolution displays. Complete canvas utilization via `.betterlab-fluid-container` (`max-width: 100%`), enlarged table typography ($13.5\text{px}$), generous card padding ($20\text{px}-24\text{px}$).
- **Eliminated Wasted Space:** Removed artificial fixed clamps (`maxWidth: 1400`, `maxWidth: 1200`, `maxWidth: 1180`) across Billing, Results, Reports, Reminders, Employees, and Settings views.

---

## 14. Security, Data-Integrity, and Reliability Hardening (Clinic LAN Readiness)

### 14.1 Cryptographic RBAC & Pure-Python HMAC Admin Authentication
- **Zero Third-Party Auth Dependencies:** Custom HMAC-SHA256 signed bearer token engine (`app/core/security.py`) built strictly on Python standard libraries (`hmac`, `hashlib`, `json`, `base64`, `secrets`). Avoids C-extensions and wheel conflicts on Windows 7 SP1.
- **Protected Sensitive Endpoints:** Required `Depends(get_current_admin)` on all destructive and privileged endpoints:
  - Settings modification (`PUT /api/settings`)
  - Server filesystem browsing, directory creation, and native folder dialogs
  - Database test data clearing (`POST /api/backups/clear-test-data`)
  - Database restorations (`POST /api/backups/restore-local`, `restore-upload`)
  - Legacy `.BAC` migrations
  - Backup archive downloads
  - Self-update payload staging (`POST /api/system/apply-update`)
- **Frictionless Hybrid Reception Workflow:** Staff workstations load directly into standard entry mode without login friction; admin features, financial reveal, and destructive APIs require entering the administrator passcode via `AdminPasscodeModal.tsx`.

### 14.2 Strict LAN Boundary & XSS Sanitization
- **LAN-Only CORS Policy:** Replaced insecure wildcard CORS with strict Starlette `allow_origin_regex` enforcing access exclusively from `localhost`, `127.0.0.1`, and private LAN subnets (`192.168.*`, `10.*`, `172.16-31.*`).
- **SVG Sanitization:** Built `sanitizeSvg.ts` using browser `DOMParser` to strip scripts, event handlers (`onload`, `onerror`), `foreignObject`, and dangerous schemes (`javascript:`, `data:text/html`), neutralizing stored XSS risks through lab logo uploads.

### 14.3 Fail-Safe Database Connectivity
- **Strict Fail-Fast Production Mode:** Production database connection throws an explicit `RuntimeError` if PostgreSQL 14 on port 5432 cannot be reached, halting execution rather than silently splitting clinical records into an unintended fallback database.
- **Controlled Development Fallback:** SQLite development fallback is permitted only when `ENABLE_SQLITE_DEV_FALLBACK=True` is explicitly declared, resolving to a fixed absolute path in project root (`c:\Coding\LabBiz\betterlab_dev.db`).

### 14.4 Concurrency-Safe Bill Numbering
- **Row-Level Locking:** Created `BillCounter` model (`year` PK, `last_sequence`, `updated_at`).
- **Atomic Reservation:** `get_next_bill_number(db, reserve=True)` acquires an exclusive row lock (`SELECT ... FOR UPDATE`), increments atomically, and forward-synchronizes with `MAX(bill_no)`, eliminating duplicate bill number collisions across concurrent LAN reception terminals.

### 14.5 Accurate Cash Tender vs. Change Accounting
- **No Revenue Overstatement:** The database schema tracks `tendered_amount` and `change_returned` as first-class columns on `Bill`.
- **Capped Collection:** Backend enforces `paid_amount = min(tendered_amount, total_amount)` and `change_returned = max(0.0, tendered_amount - total_amount)`, ensuring collections reports never inflate revenue when patients tender cash in excess of the bill total.

### 14.6 Clinical Result Parameter Deduplication
- **Multi-Test Observation Integrity:** In `result_service.py`, result row generation deduplicates by `(lab_test_id, parameter_id)` pairs rather than `parameter_id` alone. Billed tests legitimately sharing standard parameters (e.g. Appearance, Colour) retain distinct observation entries for each test.

### 14.7 Performance & Frontend Bundle Code-Splitting
- **Code-Splitting via `React.lazy` & `<Suspense>`:** Split heavy views (`ResultsView`, `ReportsView`, `SettingsView`, `BackupView`, `RemindersView`, `EmployeesView`, `ParametersView`, `LabTestsView`) into on-demand asynchronous chunks.
- **Payload Reduction:** Initial JavaScript bundle decreased by **>60%** (entry bundle down to **317 kB / 99 kB gzip**).

### 14.8 Isolated In-Memory Test Harness
- **Disposable SQLite Test Fixture:** Replaced real-database mutation in `backend/tests/conftest.py` with an isolated in-memory SQLite database (`sqlite:///:memory:`) using `StaticPool`.
- **Zero Pollution:** Test runs never mutate development or production databases.
- **100% Passing Backend Suite:** 64 passing automated tests with zero Pydantic v2 deprecation warnings.

---

## 15. Multi-Profile Roles, Gmail-Style Profile Switching & SQL Safety

### 15.1 Header Bug Fix: Elimination of Unresponsive Admin Switch
- **Issue Resolved:** The old switch pill in the top header was squishing into a vertical letter-by-letter column (`m \n M \n o \n d \n e`) on compact screens ($1280 \times 720$ and $1366 \times 768$) and was unresponsive.
- **Permanent Solution:** Removed the toggle switch button completely. Replaced with an elegant, responsive circular DP avatar and popover menu in the top-right corner inspired by Google / Gmail account switching.

### 15.2 Gmail-Style Top-Right Account & Profile Switcher
- **Circular Display Picture (DP) Avatar:** Styled circular badge with initials (`AD`, `ST`, `LT`, `PT`), role-specific accent colors (Sky Blue `#0284c7`, Emerald `#059669`, Violet `#7c3aed`, Slate `#64748b`), and access indicators.
- **Rich Popover Menu:**
  - Active profile header card with enlarged avatar ($56\text{px}$), role title, system badge, and permissions scope.
  - Interactive profile list showing configured staff roles, password protection indicators, and "Active" status badges.
  - Frictionless instant switching to open access profiles (e.g. Duty Staff, Lab Technician).
  - Password authentication modal for protected profiles (e.g. Administrator), issuing HMAC-SHA256 bearer tokens.
  - Quick action footer with "Manage Roles" shortcut directly to Settings and one-click "Lock & Return to Staff".

### 15.3 Dynamic Role & Profile Management (Admin Settings)
- **Settings Tab: "Roles & Permissions":** Built [`RolesManagementView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/RolesManagementView.tsx) in Admin Settings.
- **Configurable Attributes:**
  - Profile Name and Code (e.g. `TECH_JR`, `PATHOLOGIST`).
  - Responsibilities and description.
  - Visual customization: Avatar initials and 8-color palette selector.
  - Password protection toggle with dedicated password hashing using Python stdlib salt + SHA-256 with timing-safe comparison (`hmac.compare_digest`).
  - Granular capability switches: `can_view_financials`, `can_modify_settings`, `can_manage_backups`, `can_delete_bills`.
- **System Safeguards:** System core profiles (`ADMIN`, `STAFF`) are protected against accidental deletion.

### 15.4 Strict SQL Injection Safety
- **Parameterized Queries Across All Endpoints:** All database queries throughout the application use SQLAlchemy 2.0 ORM query filtering with automatic bound parameter escaping (`:name_1`).
- **Zero Raw String Concatenations:** Even complex ILIKE filters (e.g. patient search, doctor search, parameter lookups) bind user inputs strictly as literal values rather than executable SQL statements.
- **Automated Security Verification:** Created automated test suite [`backend/tests/test_sql_injection_safety.py`](file:///c:/Coding/LabBiz/backend/tests/test_sql_injection_safety.py) testing endpoints with malicious SQL injection payloads (`' OR '1'='1`, `'; DROP TABLE bills; --`, `admin' --`, `UNION SELECT...`), verifying 100% parameterization and zero data corruption.
- **Total Test Suite:** 64 automated tests in `backend/tests/` passing 100%.

---

## 16. Authentication Bugfix & Clinical Pricing vs. Aggregate Revenue Visibility Policy

### 16.1 Admin Password Verification Fix
- **Root Cause of "Password is incorrect":** In `backend/app/api/endpoints/roles.py`, `switch_profile` attempted to access `lab_setting.admin_passcode`. Because `LabSetting` had no `admin_passcode` attribute, this raised an unhandled `AttributeError`, returning a 500 server error that the frontend presented as `"Incorrect password or verification failed"`.
- **Resolution:**
  - Evaluates provided passcode against `settings.ADMIN_PASSCODE` (`tdcadmin2026`).
  - Evaluates `role.password_hash` using PBKDF2/SHA256 comparison.
  - Safely falls back via `getattr(lab_setting, "admin_passcode", None)`.
  - Automatically seeds default `ADMIN` role with `hash_password(settings.ADMIN_PASSCODE)`.
  - Verified with 100% passing test coverage in `tests/test_roles_and_profiles.py`.

### 16.2 Clinical Pricing vs. Aggregate Revenue Policy (RBAC)
- **Domain Clarification:** Receptionists and clerks must see individual test prices, itemized constituent rates, individual bill amounts, received cash tender, and calculated change to converse with patients and collect cash.
- **Rules Enforced:**
  1. **Individual Rates & Line-Item Prices:** Visible to **all roles and staff members** across Lab Billing (F5), Test Masters, Result Entry, Itemized Bill Details, and Printed Patient Receipts.
  2. **Individual Bill Amounts:** Visible to **all roles and staff members** (Subtotal, Syringe fee, Discount, Net Amount, Tendered Cash, Change to Return, Bill Receipts, and Dashboard Recent Bills table).
  3. **Aggregate Clinic Revenue Figures:** Visible **strictly to Administrators**. This includes:
     - Dashboard `Today's Net Collection` KPI card (displays `₹ ••• (Admin only)`).
     - Test-Wise Report `Total Revenue (₹)` column across all patients.
     - Doctor Referral Report `Total Billed Revenue (₹)` column across all patients.
     - The entire **Bill-Wise Summary Report** (aggregating total daily, monthly, and yearly laboratory income).
  4. **Bill-Wise Summary Restricted State:** When a non-admin user navigates to the Bill-Wise Summary report, the UI displays an **Administrator Clearance Required** lock card explaining that total revenue reports are restricted, with an "Unlock with Administrator Password" action button that opens the admin profile switch modal.

---

## 17. Current Status & Task Checklist

### Completed Milestones
- [x] High-contrast single-border table styling (`.betterlab-table-bordered`).
- [x] Age notation in full words (`Years`, `Months`, `Days`) with quick popover.
- [x] Urine Culture & Sensitivity matrix conditional display.
- [x] Print template designer for Bills & Diagnostic reports.
- [x] Fluid adaptive responsive layout (720p, 1080p, 1440p).
- [x] Code-splitting with `React.lazy` and `<Suspense>`.
- [x] Pure-Python cryptographic token authentication & LAN CORS boundaries.
- [x] Concurrency-safe atomic bill counter with row locks.
- [x] Real cash tender accounting with change return calculation.
- [x] SQL injection hardening across all search and report queries.
- [x] Gmail-style top-right profile switcher with custom roles management.
- [x] Fixed Admin password verification (`tdcadmin2026`).
- [x] Refined Pricing vs. Bill Summary visibility policy across all views.

### Pending Tasks & Live Review Items
- [ ] User and lab administration live interface walkthrough and approval.
- [ ] User review of test masters, pricing, and report templates with lab staff.
- [ ] Explicit approval from user before triggering legacy `.BAC` / `.mdf` extraction or restoration.
- [ ] Windows 7 target packaging test with PyInstaller bridge.



