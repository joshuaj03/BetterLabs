# 📋 BetterLab — Implementation Task Checklist

This checklist tracks all phases and milestones for building **BetterLab**.

---

## 🏗️ Phase 0: Project Setup & Architecture Initialization
- [x] Create core Git branches (`master`, `main`, `develop`, `feature/v1`)
- [x] Analyze legacy backup (`TDC1.bak`) and extract database schema & metadata
- [x] Document project context, specifications, and architecture in `memory.md`
- [x] Initialize project repository structure (`frontend/`, `backend/`, `scripts/`, `docs/`)
- [x] Setup backend foundation (**Python 3.14** + FastAPI + SQLAlchemy 2.0 + Pydantic v2)
- [x] Setup database configuration (PostgreSQL 14 with auto-provisioning & resilient SQLite dev fallback)
- [x] Setup frontend foundation (Vite + React + TypeScript + Ant Design with modern medical theme)
- [x] Create modern, streamlined Lab Dashboard shell (KPI cards, quick actions, recent bills)
- [ ] Setup 1-click desktop launcher script for staff (starts backend + frontend in desktop app mode)
- [x] Create basic `.env`, `.gitignore`, and developer guide

---

## 🗄️ Phase 1: Database Schema & Master Data Management
- [x] **Collaborative Field Review:** Clean parameters & test entities implemented per user instructions
- [x] **Database Models:**
  - [x] Departments (`Department`: name, description)
  - [x] Test Parameters (`LabTestParameter`: parameter, rate, unit, department_id, ref_range)
  - [x] Tests & Profiles (`LabTest`: test_code, test_name, department_id, test_class [Routine/Special], hide_test_name_in_result, total_amount)
  - [x] Test-Parameter Links (`LabTestParameterLink`: lab_test_id, parameter_id, display_order)
  - [x] Doctors (`Doctor`: name, qualification, hospital_clinic, phone, email, is_active)
  - [x] Patients (`Patient`: name, age_years, age_months, age_days, dob, gender, phone, address, blood_group, created_at)
  - [x] Bills (`Bill`: bill_no, patient_id, doctor_id, total, discount, syringe_amount, paid, due, payment_mode, created_at)
  - [x] Bill Items (`BillItem`: bill_id, lab_test_id, price)
  - [x] Test Results (`LabResult`: bill_id, technician_name, printed_departments, created_at, updated_at)
  - [x] Result Items (`LabResultItem`: lab_result_id, lab_test_id, parameter_id, value, is_abnormal, unit, ref_range, remarks, is_locked)
  - [x] Antibiotic Sensitivity (`LabCultureSensitivity`: bill_id, specimen, growth, organism, antibiotic_name, sensitivity_pattern, zone_diameter)
  - [x] Lab Settings (`LabSetting`: lab_name, address, telephone, mobile, registration_no, email, website, header_text, logo, license_nos, backup_paths, retention_settings)
  - [x] Employees (`Employee`: name, designation, phone, date_of_birth, date_of_joining, is_active, is_admin)
  - [x] Audit Logs (`AuditLog`: event_type, entity_type, entity_id, description, staff_name, timestamp)
- [x] **Seed & Clinical Defaults:**
  - [x] Standard clinical departments (Biochemistry, Hematology, Clinical Pathology, Microbiology, Serology, Hormones)
  - [x] Real-world test parameters with units and reference ranges
  - [x] Single and multi-parameter test panels (FBS, SUG, CBC, LIPID, ELEC, URINE, THYROID)
- [x] **Legacy Data Migration Utility:**
  - [x] Extract legacy parameters, test profiles, doctors, bills & results from `TDC1.bak` / `.BAC` (160,973 bills & 543,827 results migrated)
  - [x] Direct MTF 8KB page parsing, UTF-16LE decoding, NUL byte sanitization, batch commits & live progress bar
- [x] **Master Data CRUD Screens (Frontend):**
  - [x] Test Parameters Master (Add/Edit modal with exact fields, delete, search, department filter)
  - [x] Lab Tests & Profiles Master (Add/Edit modal with test code, name, department, routine/special, hide-name checkbox, parameter row adder, auto-calculated total amount)
  - [x] Admin vs Staff View (Role-based toggle hiding financial amounts `₹ •••` for non-admins)
  - [x] Doctor Master (manage referring doctors + default `"SELF"`, Add/Edit modal, search, delete protection)
  - [x] Employees & Staff Directory (Add/Edit employee, custom designation, DOB/DOJ date pickers, admin role)
  - [x] Lab Profile & Settings (Company name, phone, address, registration no, dual logo, print margins, past date toggle)

---

## 🧾 Phase 2: Core Patient Registration & Billing Module
- [x] **Collaborative Bill Layout Review:** Confirm final bill slip fields and modifications with user
- [x] **Bill Number Generator Service:**
  - [x] Annual sequence reset logic (`yyyydddd`, e.g., `20260001`)
  - [x] Thread-safe, collision-free bill number generation
- [x] **Patient Management & Fast Registration:**
  - [x] Fast search by phone number or patient name (auto-fill returning patients via F12)
  - [x] Quick patient registration dialog with full word Age stepper (`Years`, `Months`, `Days`)
- [x] **New Bill Creation Workflow:**
  - [x] Keyboard-optimized interface (Enter navigation, dropdown selection without premature interception)
  - [x] Searchable multi-select test/profile picker with live price summation (F2 hotkey)
  - [x] Doctor selector with fast autocomplete (`SELF` as default)
  - [x] Discount, disposable syringe charge, and final net amount calculation
  - [x] Payment processing: Cash, UPI, Card, Partial payments (tracking dues)
  - [x] Prominent Change Return Alert banner (`Give Back Change: ₹XX.XX`)
  - [x] Itemized panel breakdown with individual sub-item prices
  - [x] Global shortcuts: `F5` / `Ctrl+S` (Save), `F6` (Save & Print), `F2` (Test Search), `F12` (Patient Name)
- [x] **Bill Slip Printing:**
  - [x] Half-A4 / slip print layout conforming to approved reference design (`BillingPreview.tsx`)
  - [x] 1-click print triggering system printer dialog

---

## 🔬 Phase 3: Laboratory Result Entry & Report Generation
- [x] **Collaborative Result Layout Review:** Confirm final report template and modifications with user
- [x] **Result Entry Interface:**
  - [x] Pending results queue filtered by date and bill number
  - [x] Department sidebar and segmented department observations entry
  - [x] Tabular parameter entry showing Unit and Reference Range (editable per instance)
  - [x] Automatic Abnormal / Critical Value flagging (bold black text, dark badge indicator)
  - [x] Routine vs. Special test indicator
  - [x] **Urine CA (Culture & Sensitivity) Workflow:**
    - [x] Growth toggle / specimen / organism input
    - [x] Conditionally activate Antibiotic Sensitivity matrix ONLY if positive growth is observed
    - [x] Standard negative finding entry if sterile/no growth
  - [x] Status workflow: `Pending` ➔ `In Progress` ➔ `Completed` ➔ `Locked / Approved`
  - [x] Department-level locking and unlocking with reason
  - [x] Technician selector linked to Employees directory
- [x] **Laboratory Report PDF Generation & Printing:**
  - [x] High-quality A4 laboratory test report layout matching TDC approved reference image
  - [x] Configurable lab letterhead with dual logos, address, phone, registration no
  - [x] Patient demographics header (Name, Age, Gender, Ref Doctor, Date, Bill No, Sample Received Time, Report Time)
  - [x] 4-column parameter table (`Name of test`, `Result`, `Reference range`, `Unit`)
  - [x] Technician and Lab In-charge sign-off section
  - [x] Direct print and print anytime support (even if locked)

---

## 🔍 Phase 4: Bill & Result Records Management
- [x] **Bill Search & History (Bill Registry):**
  - [x] Server-side pagination across 160k+ records (12, 25, 50, 100, 200, view all)
  - [x] Sorted by date and time (newest first)
  - [x] Date-wise from-to filtering
  - [x] Full-text search by Bill No (`yyyydddd`), Patient Name, Phone, Doctor
  - [x] View bill details, payment status, outstanding balances
  - [x] Reprint bill slips
  - [x] Edit bill workflow prior to result entry
- [x] **Result Archive & Lookup (Results Registry):**
  - [x] Instant search for past results by patient, bill #, doctor, technician
  - [x] Sorted by date and time (newest first)
  - [x] Date-wise from-to filtering
  - [x] Result status filter (Pending/Draft, Completed, Printed & Locked)
  - [x] Dedicated pending queue count badge
  - [x] Reprint / regenerate past PDF reports anytime

---

## 📊 Phase 5: Analytics & Business Reports (✅ COMPLETED)
- [x] **Financial Privacy Guard:** Strict enforcement of amount masking for non-admin staff (`₹ •••`)
- [x] **Lab Bill Summary Report:**
  - [x] Date-range filtered collection summary (Total Billed, Total Collected, Total Due)
  - [x] Payment mode breakdown (Cash vs UPI vs Card vs Due)
  - [x] Direct Print, Print to PDF, and native Excel export
- [x] **Lab Bill Details Report:**
  - [x] Itemized report with bill items, constituent tests, departments, rates, and classification
  - [x] Expandable nested sub-tables for each bill
  - [x] Direct Print, Print to PDF, and export
- [x] **Lab Test-wise Report:**
  - [x] Test frequency and volume summary
  - [x] Revenue breakdown (masked for non-admin)
  - [x] Breakdown by Routine (In-house) vs Special (External)
  - [x] Filter by Department, specific test, and classification
  - [x] Direct Print, Print to PDF, and Excel export
- [x] **Doctor-wise Referral Report:**
  - [x] Number of patients referred per doctor
  - [x] Referral revenue per doctor
  - [x] Direct filter drill-down to view bills for any doctor
  - [x] Direct Print, Print to PDF, and Excel export
- [x] **Patient-wise Filter & History Report (All Roles):**
  - [x] Dual-mode: Period aggregate summary of all patients OR single patient clinical timeline
  - [x] Search by Patient Name, Phone number, or Bill number
  - [x] Longitudinal clinical timeline showing all historical visits, billed tests, and discrete lab results (analyte, observed value, unit, reference range, abnormal flag)
  - [x] Direct Print, Print to PDF, and Email report
- [x] **Live Dashboard KPI & Metrics:**
  - [x] Connected Dashboard KPI cards (Today's Billed, Net Collection, Pending Results, Outsourced Tests) to live database queries
  - [x] Real-time recent bills table with live PostgreSQL data

---

## 🛡️ Phase 6: System Administration & Hardening
- [x] User management with role-based access control (Admin vs Staff rate masking)
- [x] Comprehensive audit log tracking edits and deletions
- [x] **Automated Backup & Retention Manager:**
  - [x] Primary local backup folder with configurable storage path
  - [x] Secondary mirrored backup path (External USB/drive)
  - [x] Daily end-of-day cumulative backup with scheduled time picker
  - [x] Change-watermark detection (notifies staff if already backed up before shutdown)
  - [x] Rolling retention window (30 days daily retention with auto-pruning)
  - [x] Permanent Quarterly Compliance Archives (Q1, Q2, Q3, Q4)
  - [x] Google Drive Desktop local mount sync (strictly quarterly archives, both automated & on command)
  - [x] Full database restore from BetterLab `.sql.gz` backups with safety verification
  - [x] Native Windows Explorer folder picker (PowerShell STA)
- [ ] **Windows 7 Pentium Host Environment Packaging & Deployment:**
  - [ ] PyInstaller executable bundle with Windows 7 compatibility bridge (`api-ms-win-core-path-l1-1-0.dll` + UCRT)
  - [ ] Standalone 1-click desktop batch launcher for host PC (launches PostgreSQL service, backend, frontend in app mode)
  - [ ] Multi-PC local network access validation over LAN (`http://<host-ip>:8000`)

---

## 🚀 Phase 7: QC Alerts, Event Reminders & In-App Self-Updater (✅ COMPLETED)
- [x] **Quality Control (QC / EQAS) Alerts & Operational Reminders:**
  - [x] Full CRUD for laboratory events, tasks, and operational reminders (`LabReminder` model & endpoints)
  - [x] CMC EQAS monthly sample testing & deadline tracker (e.g. 20th of month submission alert)
  - [x] Operational reminders (AMC contracts, equipment calibration, license renewals, stock audits)
  - [x] Categorized filter tabs (All Tasks, Active Alerts, QC/EQAS, Equipment Maintenance, Statutory/License, Completed)
  - [x] Urgency countdown tags (`Overdue by X days`, `Due Today`, `Due in X days`) and urgency badge counts
  - [x] 1-Click "Done" action with automated next recurrence scheduling (Daily, Weekly, Monthly, Quarterly, Yearly)
  - [x] Prominent Dashboard Alert Widget with active overdue/due-today warnings and 1-click status actions
- [x] **In-App Self-Updater ("Check for Updates"):**
  - [x] Backend endpoint `GET /api/system/check-update` querying GitHub Releases API with graceful offline fallback
  - [x] Backend endpoint `POST /api/system/apply-update` for download staging and update preparation
  - [x] Admin Settings panel card with release channel, version status, and "Check for Updates" action
  - [x] Interactive Release Notes modal with "Download & Stage Update" capability
- [ ] WhatsApp integration for digital report sharing
- [ ] Digital signatures for authorized signatories

---

## 🎨 Phase 8: Dynamic Visual Print Template Designer & Layout Customizer (✅ COMPLETED)
- [x] **Print Layout Configuration Engine (Backend):**
  - [x] Database model & schema for customizable print templates (`PrintTemplate`: `template_type`, `paper_size`, `width_mm`, `height_mm`, `orientation`, `margins`, `is_preprinted`, `preprinted_header_height_mm`, `preprinted_footer_height_mm`, `max_rows_per_page`, `elements`, `table_config`)
  - [x] Factory seeder with 4 TDC standard presets matching physical reference stationery (`TDC Pre-printed Bill Slip`, `TDC Pre-printed Result Letterhead`, `TDC Plain Paper A4 Result`, `TDC Plain Paper Bill Slip`)
  - [x] RESTful API endpoints for CRUD, active default toggling, custom preset creation, and factory reset (`/api/print-templates`)
  - [x] Automated test suite in `tests/test_print_templates.py` with 100% pass rate
- [x] **Visual Template Customizer & Designer UI (Admin Settings):**
  - [x] WYSIWYG Drag-and-Drop canvas with true millimeter-to-pixel scaling, zoom slider, millimeter grid overlay, and pre-printed stationery shaded blank zones
  - [x] Paper geometry selector: standard presets (A4, A5, Letter) and custom paper dimensions (manual width/height in mm)
  - [x] Insert Palette for dynamic clinical tokens (`{{patient_name}}`, `{{bill_no}}`, `{{doctor_name}}`, `{{age_gender}}`, `{{total_amount}}`, etc.) and static text / shapes
  - [x] Interactive Property Inspector: millimeter positioning (X, Y, W, H), typography (font size, bold, italic, underline, alignment), borders, background, and delete
  - [x] Table configuration: column layout, row height, font size, border styles (`grid`, `horizontal_lines`, `none`)
  - [x] Multi-page continuation simulation (`max_rows_per_page`) with page navigation and test sample printing
- [x] **Runtime Printing Integration (Lab Billing & Results):**
  - [x] Reusable physical print renderer (`PrintDocumentRenderer.tsx`) with `@page` media rules and page-break support
  - [x] Integrated in `BillingView.tsx`: loads active bill template, template selector dropdown, 1-click toggle between "Stationery Mode" and "Plain White Paper", and clean multi-item pagination
  - [x] Integrated in `ResultsView.tsx`: loads active result template, department filter, stationery letterhead blank margin support, and continuation page support
  - [x] Full browser subagent verification of live bill slip and result report print previews with captured screenshots

