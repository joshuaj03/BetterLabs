# 📋 BetterLab — Implementation Task Checklist

This checklist tracks all phases and milestones for building **BetterLab**.

---

## 🏗️ Phase 0: Project Setup & Architecture Initialization
- [x] Create core Git branches (`master`, `main`, `develop`, `feature/v1`)
- [x] Analyze legacy backup (`TDC1.bak`) and extract database schema & metadata
- [x] Document project context, specifications, and architecture in `memory.md`
- [x] Initialize project repository structure (`frontend/`, `backend/`, `scripts/`, `docs/`)
- [x] Setup backend foundation (**Python 3.12+** + FastAPI + SQLAlchemy + Alembic + Pydantic v2)
- [x] Setup database configuration (PostgreSQL with auto-provisioning & resilient SQLite dev fallback)
- [x] Setup frontend foundation (Vite + React + TypeScript + Ant Design with modern medical theme)
- [x] Create modern, streamlined Lab Dashboard (pure diagnostic lab focus; eliminate legacy hospital clutter)
- [ ] Setup 1-click desktop launcher script for staff (starts backend + frontend in app mode)
- [x] Create basic `.env`, `.gitignore`, and developer guide

---

## 🗄️ Phase 1: Database Schema & Master Data Management
- [x] **Collaborative Field Review:** Clean parameters & test entities implemented per user instructions
- [x] **Database Models:**
  - [x] Departments (`Department`: name, description)
  - [x] Test Parameters (`LabTestParameter`: parameter, rate, unit, department_id, ref_range)
  - [x] Tests & Profiles (`LabTest`: test_code, test_name, department_id, test_class [Routine/Special], hide_test_name_in_result, total_amount)
  - [x] Test-Parameter Links (`LabTestParameterLink`: lab_test_id, parameter_id, display_order)
  - [x] Doctors (`Doctor`: name, qualification, hospital_clinic, phone, email, commission_percentage, is_active)
  - [ ] Patients (`Patient`: name, age, dob, gender, phone, address, created_at)
  - [ ] Bills (`Bill`: bill_no, patient_id, doctor_id, total, discount, paid, due, payment_mode, created_at)
  - [ ] Bill Items (`BillItem`: bill_id, lab_test_id, price)
  - [ ] Test Results (`LabResult`: bill_id, test_id, parameter_id, value, is_abnormal, remarks)
  - [ ] Antibiotic Sensitivity (`CultureAntibioticResult`: bill_id, test_id, organism, antibiotic_name, sensitivity_pattern, zone_diameter)
  - [ ] Lab Settings (`LabSetting`: lab_name, address, phone, header_text, logo, license_nos)
- [x] **Seed & Clinical Defaults:**
  - [x] Standard clinical departments (Biochemistry, Hematology, Clinical Pathology, Microbiology, Serology, Hormones)
  - [x] Real-world test parameters with units and reference ranges
  - [x] Single and multi-parameter test panels (FBS, SUG, CBC, LIPID, ELEC, URINE, THYROID)
- [ ] **Legacy Data Migration Utility:**
  - [ ] Extract legacy parameters, test profiles, doctors, bills & results from `TDC1.bak`
- [x] **Master Data CRUD Screens (Frontend):**
  - [x] Test Parameters Master (Add/Edit modal with exact fields, delete, search, department filter)
  - [x] Lab Tests & Profiles Master (Add/Edit modal with test code, name, department, routine/special, hide-name checkbox, parameter row adder, auto-calculated total amount)
  - [x] Admin vs Staff View (Role-based toggle hiding financial amounts for non-admins)
  - [x] Doctor Master (manage referring doctors + default `"SELF"`, Add/Edit modal, search, delete protection)
  - [ ] Lab Profile & Settings (customize letterhead, logo, print margins)

---

## 🧾 Phase 2: Core Patient Registration & Billing Module
- [ ] **Collaborative Bill Layout Review:** Confirm final bill slip fields and modifications with user
- [ ] **Bill Number Generator Service:**
  - [ ] Annual sequence reset logic (`yyyydddd`, e.g., `20260001`)
  - [ ] Thread-safe, collision-free bill number generation
- [ ] **Patient Management & Fast Registration:**
  - [ ] Fast search by phone number or patient name (auto-fill returning patients via F12)
  - [ ] Quick patient registration dialog
- [ ] **New Bill Creation Workflow:**
  - [ ] Keyboard-optimized interface (fast tab navigation)
  - [ ] Searchable multi-select test/profile picker with live price summation
  - [ ] Doctor selector with fast autocomplete (`SELF` as default)
  - [ ] Discount and final amount calculation
  - [ ] Payment processing: Cash, UPI, Card, Partial payments (tracking dues)
- [ ] **Bill Slip Printing:**
  - [ ] Half-A4 / slip print layout conforming to approved reference design
  - [ ] 1-click print triggering system printer dialog

---

## 🔬 Phase 3: Laboratory Result Entry & Report Generation
- [ ] **Collaborative Result Layout Review:** Confirm final report template and modifications with user
- [ ] **Result Entry Interface:**
  - [ ] Pending results queue filtered by date and bill number
  - [ ] Tabular parameter entry showing Unit and Reference Range
  - [ ] Automatic Abnormal / Critical Value flagging (High / Low indicators)
  - [ ] Routine vs. Special test indicator
  - [ ] **Urine CA (Culture & Sensitivity) Workflow:**
    - [ ] Growth toggle / organism input
    - [ ] Conditionally activate Antibiotic Sensitivity grid ONLY if positive growth is observed
    - [ ] Standard negative finding entry if sterile/no growth
  - [ ] Status workflow: `Pending` ➔ `In Progress` ➔ `Completed` / `Verified`
- [ ] **Laboratory Report PDF Generation & Printing:**
  - [ ] High-quality A4 laboratory test report layout matching approved reference image
  - [ ] Configurable lab header/letterhead with logo, contact, accreditation details
  - [ ] Patient demographics header (Name, Age, Gender, Ref Doctor, Date, Bill No)
  - [ ] Formatted parameter tables with clear abnormal highlights
  - [ ] Technician and Lab In-charge sign-off section
  - [ ] Direct print and PDF download support

---

## 🔍 Phase 4: Bill & Result Records Management
- [ ] **Bill Search & History:**
  - [ ] Search by Bill No (`yyyydddd`), Patient Name, Phone, or Date range
  - [ ] View bill details, payment history, outstanding balances
  - [ ] Reprint bill slips
  - [ ] Edit bill permissions (role-restricted) with audit log
- [ ] **Result Archive & Lookup:**
  - [ ] Instant search for past results by patient
  - [ ] View chronological test history for a patient
  - [ ] Reprint / regenerate past PDF reports

---

## 📊 Phase 5: Analytics & Business Reports
- [ ] **Financial Privacy Guard:** Enforce that all amount/financial figures are strictly restricted to Admin users
- [ ] **Lab Bill Summary Report (Admin Only):**
  - [ ] Date-range filtered collection summary (Total Billed, Total Collected, Total Due)
  - [ ] Payment mode breakdown (Cash vs UPI vs Card)
  - [ ] Export to Excel and PDF
- [ ] **Lab Bill Details Report (Admin Only):**
  - [ ] Itemized report with bill items, tests, and amounts
  - [ ] Export to Excel and PDF
- [ ] **Lab Test-wise Report:**
  - [ ] Test frequency and volume summary
  - [ ] Revenue breakdown (Admin only)
  - [ ] Breakdown by Routine (In-house) vs Special (External)
  - [ ] Filter by specific test
- [ ] **Doctor-wise Report:**
  - [ ] Number of patients per doctor
  - [ ] Referral revenue per doctor (split by Routine vs Special) (Admin only)
  - [ ] Export to Excel and PDF
- [ ] **Patient-wise Filter & History Report (All Roles):**
  - [ ] Search and filter reports by Patient Name, Patient ID, or Phone
  - [ ] Comprehensive patient visit and test history over time
  - [ ] Export to Excel and PDF

---

## 🛡️ Phase 6: System Administration & Hardening
- [ ] User management with role-based access control (Admin, Receptionist, Technician)
- [ ] Comprehensive audit log tracking all edits, deletions, and adjustments
- [ ] **Automated Backup & Retention Manager:**
  - [ ] Unified single local backup folder (`backups/`)
  - [ ] Daily end-of-day cumulative full backup
  - [ ] End-of-quarter consolidation: Archive latest full backup as quarterly milestone + sync to Google Drive
  - [ ] Automated purge of intermediate daily backups for elapsed quarters (retaining 4 quarterly backups/year)
- [ ] **Windows 7 Pentium Host Environment Validation:**
  - [ ] Install and configure **PostgreSQL 14** (port 5432, `betterlabs`) as background Windows service
  - [ ] Configure PyInstaller bundle with Windows 7 compatibility bridge (`api-ms-win-core-path-l1-1-0.dll` + UCRT)
- [ ] Standalone 1-click desktop packaging (bundled executable / desktop shortcut launching in Chrome/Edge App Mode)
- [ ] Multi-PC local network access validation (Host PC server + Client PCs over LAN at `http://<host-ip>:8000`)

---

## 🚀 Phase 7: Advanced Features (Roadmap / Phase 2+)
- [ ] **In-App Self-Updater ("Check for Updates"):**
  - [ ] Backend endpoint `GET /api/system/check-update` (queries GitHub Releases API)
  - [ ] Settings UI modal/banner showing release notes and "Update Now" button
  - [ ] Background payload download and seamless application restart
- [ ] Google Drive automatic database backup sync
- [ ] WhatsApp integration for digital report sharing
- [ ] Digital signatures for authorized signatories
- [ ] Lab equipment direct interface (WiFi / Serial / ASTM protocol)
