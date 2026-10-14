# 🧠 BetterLab — Project Memory & Context Knowledge Base

**Last Updated:** October 14, 2026  
**Project Name:** BetterLab (formerly LabBiz)  
**Repository Path:** `c:\Coding\LabBiz`  
**GitHub Remote:** `https://github.com/joshuaj03/BetterLabs.git` (Private)  
**Git Branch Lifecycle:**
- `feature/v1`: Active module implementation branch.
- `develop`: Integration & active development branch (merges feature branches).
- `main`: Candidate testing & certification branch (merges develop when prototype is ready).
- `master`: Production release only (merges main once certified stable and usable).

---

## 1. Project Background & Context
- **Business Domain:** Clinical medical laboratory performing tests on blood, urine, and other bodily fluids.
- **Workflow:** 
  - Routine tests: Performed in-house using laboratory equipment / manual testing.
  - Special tests: Sent to external referral laboratories with specialized equipment or dedicated consulting doctors.
- **Legacy System:**
  - Application: **Lab Biz V3.6** (Registered June 19, 2019; vendor: DCS Softwares / IBIZ2005).
  - Database: **Microsoft SQL Server 2005 Express** (Database: `TDC1`, files: `TDC1.mdf`, `TDC_log.ldf`).
  - Reason for replacement: Legacy software is from 2014-2019, discontinued by vendor, buggy, running on Windows 7, cannot be updated or maintained.
- **Scale:** 
  - 40 to 60 patients per day.
  - Operates 7 days a week.

---

## 2. Hardware & Deployment Requirements
1. **Current Hardware:**
   - 1 PC running Windows 7, operational during lab business hours.
   - The PC is shut down every evening.
   - Staff requires a **1-click desktop shortcut (`.exe`)** to launch the software immediately.
   - **Zero terminal / command-line interaction** for staff.
2. **Future Hardware (Phase 2):**
   - 2 PCs connected over a local area network (LAN/Wi-Fi).
   - Main PC acts as host/server; second PC operates as a client station simultaneously.
3. **Connectivity:**
   - Primarily offline-first (LAN). Can be connected to the internet for cloud backup (Google Drive) and WhatsApp integrations.

---

## 3. Technology Stack Decisions
- **Application Structure:** Desktop-wrapped Local Web Application (FastAPI backend + React frontend wrapped into a 1-click executable or desktop launcher).
- **Desktop Experience:** Production-grade 1-click launcher (`BetterLab.exe`) placed on the desktop. Opens immediately in a dedicated, distraction-free desktop application window (no browser address bar, tabs, or popups).
- **Frontend:**
  - React 18+ with TypeScript
  - Modern, purpose-built diagnostic laboratory UI (NOT copying the outdated, hospital-adapted legacy interface).
  - UI Library: Ant Design (antd) customized with clean, modern tokens and medical color palette.
  - Highly intuitive, keyboard-first navigation (F12 Patient Search, F5 Save, F6 Print, Tab/Enter workflows for rapid reception billing & result entry).
  - Terminology refined specifically for laboratory diagnostics (removing obsolete hospital ward/bed/inpatient jargon).
- **Backend:**
  - **Python 3.12+** / FastAPI (modern, fast, high performance, async, OpenAPI/Swagger documentation).
  - Background service / daemon managed seamlessly by desktop launcher.
- **Database: PostgreSQL (Recommended over legacy SQL Server 2005)**
  - Legacy SQL Server 2005 is end-of-life, unsupported on modern Windows 10/11, and has artificial 1GB RAM/10GB size caps.
  - PostgreSQL is open-source, rock-solid across Windows 7/10/11, has a lightweight ~40MB footprint, native multi-PC LAN networking, and 1-click automated backup exports.
  - SQLAlchemy 2.0 ORM abstracts database queries cleanly.
- **Backup & Retention Policy (Unified Daily + Quarterly Consolidation):**
  - **Single Unified Location:** All local backups are kept in one dedicated folder (`backups/`), plus cloud sync to Google Drive.
  - **Daily EOD Backup:** At the end of each working day, a cumulative full backup of the entire database is generated.
  - **Quarterly Cleanup & Milestone Archival:** At the end of each quarter (Q1 March, Q2 June, Q3 September, Q4 December), the latest cumulative full backup is locked as the official quarterly milestone backup and synced to Google Drive.
  - The preceding daily backup files for that quarter are then automatically purged.
  - **Result:** Keeps 4 clean quarterly backups per year instead of 365 massive redundant full-backup files.
- **Reporting & Document Generation:**
  - PDF generation for bills and laboratory reports (WeasyPrint / ReportLab).
  - Dedicated sub-half A4 slip printer template matching legacy slip layout (with user modifications to be reviewed).
  - A4 Lab Result Report matching the dual-logo header, demographics block, and 3-column parameter table (`Name of Test`, `Result`, `Normal Value`).
  - Excel data export for all reports and accounting summaries.

---

## 4. Functional Specifications & Business Rules

### 4.1 Bill Numbering
- **Format:** `yyyydddd` (e.g., `20260001`, `20260002`).
- 4-digit current year + 4-digit sequential integer starting from `0001` each calendar year.
- **No hyphens or separators.**

### 4.2 Patient Management & Billing
- Patient details: Full Name, Age/DOB, Gender, Phone Number, Address/City.
- Referral: Prescribing Doctor selected from searchable dropdown, or `"SELF"`.
- Tests on Bill: Single tests or test profiles/packages.
- Rates: Defined per test.
- Tax/GST: **Exempt** (medical diagnostics are exempt from GST).
- Payment Modes: Cash, UPI, Card, Partial payments (tracking outstanding balance).
- Printing: Bill slip printed on half-A4 or custom slip size (non-thermal).

### 4.3 Test & Parameter Management (Strict Schema)

#### 1. Lab Test Parameter (`LabTestParameter`)
The atomic test measurement unit. **Only the following fields are kept (all other legacy hospital fields removed):**
- `Parameter`: Full name of the individual parameter (e.g. `FBS`, `PPBS`, `Sodium`, `Serum Bilirubin Total`, `Hemoglobin`).
- `Rate`: Default price/rate for this individual parameter (₹).
- `Unit`: Unit of measurement (e.g. `mg/dl`, `U/L`, `gm/dl`, `%`).
- `Department`: Dropdown list (e.g. `Biochemistry`, `Hematology`, `Clinical Pathology`, `Microbiology`).
- `Ref Range`: Multiline/text containing reference normal ranges (e.g. `70-110`, `Upto 1.0`, `Adult: 25-147`).
- Action: Save and Close.

#### 2. Lab Tests (`LabTest`)
The billable test entity selected during billing. A Lab Test can represent a single parameter OR a group/battery of related parameters.
- `Test Code`: Short mnemonic code used for rapid typing and search (e.g. `NA` for Sodium, `TG` for Triglycerides, `SUG` for Sugar, `LFT` for Liver Function Test).
- `Test Name`: Full name of the test or profile (e.g. `Sodium`, `Triglycerides`, `Sugar (FBS + PPBS)`, `Liver Function Test`).
- `Department`: Dropdown list.
- `Test Class`: Dropdown with exactly two options:
  - `Routine test` (performed in-house)
  - `Special test` (outsourced to external lab)
- `Hide TestName in Result`: Checkbox. If checked, only the test code and parameter rows appear in the printed result (hiding the parent test name heading).
- `Parameters Table`: Multi-row table of linked parameters:
  - Each row selects a `Parameter` from a dropdown populated from `LabTestParameter`.
  - Auto-populates `Rate`, `Unit`, and `Ref Range`.
- `Total Amount`: Auto-calculated sum of the rates of all included parameters (or custom test price).
- Action: Save and Close.

#### 3. Real-World Billing & Result Linkage:
- **Billing:** Receptionist types either `Test Code` (e.g. `SUG`, `TG`) OR `Test Name` (e.g. `Sugar`), selects from the dropdown, and it adds the `LabTest` to the bill.
- **Results:** The bill's `LabTest`s are expanded in the Result Entry screen to display their constituent `TestParameter` rows for value entry.
- **Printing:**
  - If `Hide TestName in Result` is unchecked: Prints the Test Name header (e.g. `LIVER FUNCTION TEST`) with its parameters underneath.
  - If checked: Prints only the code / parameter rows directly without the test heading.

### 4.4 Result Entry & Printing
- Result entry form dynamically structured for the tests on the bill.
- **Urine Culture & Sensitivity ("Urine CA") Workflow:**
  - The Antibiotic Sensitivity (legacy "Medicine") grid is **conditionally enabled ONLY when a Urine Culture test shows positive bacterial growth**.
  - If sterile / no growth: Technicians simply record standard negative findings (e.g., "No pathogenic growth after 48h incubation").
  - If growth is observed: The antibiotic sensitivity table is populated (Organism isolated, colony count, and antibiotic sensitivity pattern: Sensitive [S], Intermediate [MS/I], Resistant [R], plus Zone of Inhibition).
- High/Low abnormal value highlighting across all tests.
- Printing: **A4 paper size** with customizable Lab Letterhead (Lab Name, Logo, Address, Accreditations, Contact details).
- Multi-parameter tabular formatting with Parameter, Result, Unit, and Reference Range.
- **Interactive Field Refinement:** Rather than blindly replicating bloated hospital screens, each form (Billing, Result Entry, Reports) will have its fields reviewed and refined collaboratively with the user before building.

### 4.5 Reporting & Analytics
- All reports support custom **Date Filters** (From Date - To Date):
  1. **Lab Bill Summary:** High-level summary of bills, total amounts, discounts, net collection, payment mode breakdown (Admin only).
  2. **Lab Bill Details:** Comprehensive bill report including individual tests conducted and itemized amounts (Admin only).
  3. **Lab Test-wise Report:** Count and revenue grouped by test, filtered by Routine vs Special.
  4. **Doctor-wise Report:** Patient count and referral revenue generated per doctor (Admin only).
  5. **Patient-wise Report & History:** Search and filter by patient to view all bills, tests conducted, and longitudinal clinical test history over time.
- All reports printable and exportable to **Excel** and **PDF**.

### 4.6 Security & Role-Based Access Control (RBAC)
- Login authentication with username and password.
- **Financial Amount Privacy Rule:**
  - **Amount / Financial information (total revenue, collections, billing amounts, prices, financial summaries) is visible ONLY to Administrators.**
  - Non-admin staff (Receptionist, Technician) can register patients, select requested tests, enter test results, and generate reports without seeing sensitive lab revenue/financial analytics.
- Complete Audit Logging: System tracks all billing, editing, result modifications, and deletions with user and timestamp.

### 4.7 Development & Interaction Guidelines
- **Backend First:** Fully implement and verify database schemas, business rules, services, calculations, and REST APIs before building the frontend screens.
- **No Assumptions:** Always ask the user to clarify the exact domain logic, reasons, and workflows for each section rather than building with vague assumptions.
- **UI Interaction Rule:** Clicking anywhere outside menus/panels should collapse or navigate back intuitively without hunting for tiny back buttons.

### 4.8 Implemented Master Modules & Interactive Prototype Status (October 2026)
- **Backend Architecture (`backend/`):**
  - **Models:** `Department`, `LabTestParameter`, `LabTest`, `LabTestParameterLink`, `Doctor`.
  - **Database Status:** Fully active on PostgreSQL 5432 (`betterlabs` database). SQLAlchemy configured with `postgresql+psycopg2://` driver. Resilient SQLite dev fallback maintained.
  - **Seeding:** Auto-seeds 6 standard clinical departments, realistic test parameters/panels (FBS, SUG, CBC, LIPID, ELEC, URINE, THYROID), and default doctors (with protected `SELF` walk-in).
  - **REST Endpoints:** CRUD for `/api/departments`, `/api/parameters`, `/api/tests`, `/api/doctors`.
  - **Automated Tests:** 12 automated unit & integration tests passing via `pytest` (`test_doctors.py`, `test_parameters_and_tests.py`).
- **Frontend Architecture (`frontend/`):**
  - **Test Parameters Master UI (`ParametersView.tsx`):**
    - Master parameters table with search by parameter name and department filter.
    - Add/Edit Modal matching user specification and legacy image `IMG-20261014-WA0028.jpg`:
      - `Parameter` (name)
      - `Rate` (₹ price)
      - `Unit` (measurement)
      - `Department` (dropdown)
      - `Ref Range` (normal biological reference values)
      - Save button & Close button.
  - **Lab Tests & Profiles Master UI (`LabTestsView.tsx`):**
    - Master lab tests table with search by code/name, department filter, and routine/special filter.
    - Add/Edit Modal matching exact domain rules:
      - `Test Code` (uppercase short code e.g. `SUG`, `CBC`)
      - `Test Name` (full test or panel name)
      - `Department` (dropdown)
      - `Test Class` (`Routine test` [in-house] vs `Special test` [outsourced])
      - `Hide TestName in Result` checkbox
      - Parameter selection & dynamic multi-row table (showing each parameter with rate, unit, ref range)
      - `Total Amount` auto-calculation (summing rates with discount override)
      - Save button & Close button.
  - **Doctors Directory UI (`DoctorsView.tsx`):**
    - Master doctors table showing Doctor Name, Department/Specialization, and Hospital.
    - Add/Edit Doctor Modal strictly with user-specified fields: `Doctor Name` (required/non-nullable), `Department`, `Hospital`, `Save` and `Close` buttons.
    - Delete protection for default `SELF` doctor.
  - **Security / RBAC:** Admin Mode / Staff Mode toggle in top header. When in Staff Mode, financial rates and totals are automatically masked (`₹ •••`).
  - **Billing Quick-Search Preview (`BillingPreview.tsx`):**
    - Dual autocomplete test selection by either `Test Code` or `Test Name`.
    - Dynamic `Ref Doctor` searchable selector loaded from `/api/doctors`, defaulting to `SELF`.
    - Auto-populates test rates, displays panel parameter breakdowns, and calculates bill totals.
  - **Keyboard Navigation:** F5 key intercepted globally to navigate instantly to Lab Billing without reloading the web page.

### 4.9 Future Phases
- **Phase 2:** Multi-PC LAN deployment, WhatsApp integration (sending PDF bills and reports), Digital Doctor Signature, Google Drive cloud backup.
- **Phase 3:** Direct lab analyzer equipment integration (WiFi/Serial/ASTM/HL7).

---

## 5. Legacy System Data Analysis (`TDC1.bak`)
- **Format:** Microsoft Tape Format (MTF) / SQL Server Backup.
- **Original Instance:** `USER-PC\IBIZ2005` running SQL Server 2005.
- **Key Tables identified:**
  - `tblLabParameterDetails` (Parameter definitions, units, ranges)
  - `tblLabResultAntibiotics`, `tblLabResultSolutions` (Microbiology & culture results)
  - `tblBillerPriceList` (Price lists and tariffs)
  - `TestAndExaminations` / `tblLabTest` (Test definitions)
  - `tblArrearMaster`, `tblDeductible` (Balances and financial records)
- Migration strategy will extract test master data, reference ranges, and doctor lists from the legacy database.

---

## 6. Execution Issue Resolution
- **Why Image Processing Failed:** 31 high-resolution camera photos (each 4–7 MB) were in `Screenshots_from_existing_system`. The previous agent attempted to read multiple multi-megabyte image files directly into the LLM context, which quickly exceeded context window token limits and caused repeated compaction checkpoints and process hangs.
- **Solution:** Image analysis will be executed via targeted lightweight inspection or compressed downsampled thumbnails, without dumping raw high-res images into the prompt stream. All key system specs have already been recovered from the backup files, registration documents, and user input.
