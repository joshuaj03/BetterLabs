# 🏥 BetterLab (LabBiz) — AI Agent Rules & Operational Guidelines

This file is automatically loaded by Google Antigravity across all sessions. It defines the core rules, architecture constraints, and business logic for **BetterLab** (diagnostic laboratory software replacing legacy *Lab Biz V3.6* for TDC Medical Laboratory).

---

## 🚨 Critical Guardrails (Must Never Violate)

1. **Strict Git Branch Policy:**
   - Active development is strictly on the active feature branch (currently `feature/result-page`).
   - **NEVER** push, commit, or merge directly into `develop`, `main`, or `master` without explicit user sign-off.
   - Milestone progression: `feature/result-page` ➔ `develop` (integration) ➔ `main` (candidate testing) ➔ `master` (production release).

2. **Legacy Database (.BAC) Constraint:**
   - **Under NO circumstances execute or trigger `.BAC` / `.mdf` extraction or restoration** until the user and lab administration explicitly test and approve the full frontend interface live.

3. **No Assumptions Rule:**
   - Always clarify domain terminology, laboratory workflows, and clinical calculations with the user before coding. Build iteratively with live reviews.

---

## 🛠️ Stack & Development Commands

* **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2.
  * Virtualenv: `.venv`
  * Dev Server: `.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000` (run from `backend/`)
  * Tests: `pytest` (run from `backend/`, test suite must remain 100% passing)
* **Frontend:** React 18, TypeScript, Vite, Ant Design (antd) 5.x, Dayjs.
  * Dev Server: `npm run dev` (run from `frontend/`, default port 5173)
* **Databases:**
  * Development / Offline: SQLite (`betterlab_dev.db`)
  * Production / Target: **PostgreSQL 14** (strictly version 14 for Windows 7 support) on port 5432 (`betterlabs`).
* **Target Hardware & Environment:**
  * **Main Host PC:** Windows 7, Intel Pentium, 4GB RAM. Runs PostgreSQL 14 service + BetterLab backend server. Single-click desktop launcher for local reception/staff.
  * **Client PCs (LAN):** Windows 7 / 10 / 11. Connect via browser at `http://<main-pc-ip>:8000` (zero database or Python installation required).
  * **Windows 7 Packaging:** Executable bundled via PyInstaller with Windows 7 compatibility bridge (`api-ms-win-core-path-l1-1-0.dll` + Universal C Runtime).
* **Self-Updater ("Check for Updates"):**
  * Admin Settings panel provides an in-app "Check for Updates" button backed by GitHub Releases API (`GET /api/system/check-update`) for one-click downloading and patching.

---

## 📋 Core Clinical & Business Logic

### 1. Lab Billing & Invoicing
* **Bill Numbering:** Format `yyyydddd` (e.g. `20260001`). 4-digit calendar year + 4-digit sequential integer. Auto-resets to `0001` each new year.
* **Age Notation:** Strictly write full words: **`Years`**, **`Months`**, **`Days`** (never abbreviate to `Y`, `M`, `D`).
* **Test Breakdown:** Panels (e.g. `SUGAR`) render parent items and individual constituent parameters (e.g. `FBS (₹50.00)`, `PPBS (₹50.00)`) with clear horizontal price alignment.
* **Cash Return Notice:** If `Received Cash > Net Amount`, highlight the change return prompt prominently (e.g., *"Give Back Change: ₹XX.XX"*).
* **Keyboard Navigation:** High-speed laboratory workflow where clerks advance via `Enter` / keyboard arrow selection without premature menu popping. Global shortcuts: `F5`/`Ctrl+S` (Save), `F6` (Save & Print), `F2` (Test Search), `F12` (Patient Name).
* **RBAC & Privacy:** Financial numbers (rates, totals, discounts) are visible strictly to Administrators (`isAdmin === true`). Non-admin receptionists see masked values (`₹ •••`).

### 2. Lab Results & Verification
* **Lifecycle:** `Pending` ➔ `In Progress` ➔ `Completed` ➔ `Approved` (by Pathologist/Doctor). Approved records are locked from routine modification.
* **Abnormal High / Low Evaluation:** Automatically flag out-of-range numerical/text values against reference ranges with red/amber badges (`H` / `L`).
* **Special Workflows:** Urine Culture & Sensitivity (Urine CA) renders the antibiotic sensitivity matrix conditionally only when culture growth is positive.
* **Letterhead Printing:** Diagnostic A4 report format matching TDC Medical Laboratory standards (dual logos, patient banner, 3-column table: Test Name, Result, Reference Value). Respect `hide_test_name_in_result` flags.

---

## 📁 Key File Locations

* **Backend Services & API:**
  * Bills: [`backend/app/api/endpoints/bills.py`](file:///c:/Coding/LabBiz/backend/app/api/endpoints/bills.py), [`backend/app/services/bill_service.py`](file:///c:/Coding/LabBiz/backend/app/services/bill_service.py)
  * Patients: [`backend/app/api/endpoints/patients.py`](file:///c:/Coding/LabBiz/backend/app/api/endpoints/patients.py), [`backend/app/schemas/patient.py`](file:///c:/Coding/LabBiz/backend/app/schemas/patient.py)
  * Results: [`backend/app/services/result_service.py`](file:///c:/Coding/LabBiz/backend/app/services/result_service.py)
  * DB Models: [`backend/app/models/`](file:///c:/Coding/LabBiz/backend/app/models/)
* **Frontend UI Components:**
  * Billing: [`frontend/src/components/BillingView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/BillingView.tsx)
  * Age Popover: [`frontend/src/components/AgeInputPopover.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/AgeInputPopover.tsx)
  * High-Contrast Table CSS: [`frontend/src/index.css`](file:///c:/Coding/LabBiz/frontend/src/index.css)
  * Tests & Parameters: [`frontend/src/components/LabTestsView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/LabTestsView.tsx), [`frontend/src/components/ParametersView.tsx`](file:///c:/Coding/LabBiz/frontend/src/components/ParametersView.tsx)
  * App Layout: [`frontend/src/App.tsx`](file:///c:/Coding/LabBiz/frontend/src/App.tsx)
