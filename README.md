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

### 4. Lab Results Entry (In Progress 🚧)
- Bill-to-result queue linking itemized bills to technician entry forms.
- Dynamic parameter fields with reference range comparison and abnormal value flagging.
- Conditional antibiotic sensitivity grid for positive Urine Culture tests.
- Approval and verification status lifecycle (Draft ➔ Completed ➔ Approved).

### 5. Document Generation & Reports (Planned 📅)
- Official A4 Diagnostic Test Report with lab letterhead, dual logos, and 3-column layout.
- Date-range analytics: Bill Summary, Itemized Details, Routine vs Special tests, Doctor Referrals, and Patient Longitudinal History.
- Export to PDF and Excel.

---

## 🛠️ Technology Stack

- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, Uvicorn
- **Database:** PostgreSQL 16 (port 5432, database `betterlabs`) with SQLite dev fallback
- **Frontend:** React 18, TypeScript, Vite, Ant Design (antd) 5.x, Dayjs
- **Testing:** Pytest (18 automated tests passing)

---

## 🚀 Quickstart & Local Development

### 1. Prerequisites
- Python 3.12+ (virtual environment located in `.venv`)
- Node.js 18+ and npm
- PostgreSQL 16 running on port 5432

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
- `feature/v1`: Active feature development branch where new modules and refinements are implemented.
- `develop`: Integration branch where feature branches are merged and tested.
- `main`: Candidate testing and certification branch.
- `master`: Production release branch (only merged after explicit certification and user approval).

> **Note:** All active commits remain strictly on `feature/v1` until user approval is given to merge.

---

## 📖 Key Documentation
- [memory.md](file:///c:/Coding/LabBiz/memory.md) — Comprehensive project memory, business rules, and technical specifications.
- [task_checklist.md](file:///c:/Coding/LabBiz/task_checklist.md) — Detailed multi-phase roadmap and feature tracking.
