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

### 7. Analytics & Business Reports (In Progress / Next Milestone 🚧)
- Date-range analytics: Lab Bill Collection Summary, Itemized Details Report, Routine vs Special Tests, Doctor Referrals, and Longitudinal Patient History.
- Live Dashboard KPI cards connected to real-time database queries.
- Export to Excel and PDF / Print.

---

## 🛠️ Technology Stack

- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, Uvicorn
- **Database:** PostgreSQL 14 (port 5432, database `betterlabs`) with SQLite dev fallback
- **Frontend:** React 18, TypeScript, Vite, Ant Design (antd) 5.x, Dayjs
- **Testing:** Pytest (29 automated tests passing, 100% green)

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
