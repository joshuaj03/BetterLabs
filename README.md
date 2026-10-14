# 🧪 BetterLab

**BetterLab** is a modern, fast, and reliable Laboratory Management and Business Operations System built for medical diagnostic laboratories. It is designed to replace legacy lab software with an intuitive, keyboard-first, and network-ready solution.

---

## 📌 Project Overview
- **Name:** BetterLab
- **Core Modules:**
  - Patient Registration & Rapid Billing
  - Laboratory Test & Parameter Result Entry
  - A4 Laboratory Report Printing & Sub-half A4 Bill Slip Printing
  - Complete Date-wise Analytics (Bill Summary, Itemized Details, Routine vs. Special Tests, Doctor Referrals)
  - Patient Longitudinal Test History
  - Multi-user Network Ready (Host PC + LAN Client Stations)

---

## 📂 Repository Structure
```
LabBiz/
├── backend/                  # FastAPI REST API, database models, business logic
├── frontend/                 # React + TypeScript + Ant Design client UI
├── scripts/                  # Data migration from legacy MSSQL, backup & launchers
├── docs/                     # Specifications, technical designs, user guides
├── memory.md                 # Project memory & consolidated business rules
├── task_checklist.md         # Phased implementation checklist & progress
└── README.md                 # Project overview & quick start
```

---

## 🌿 Git Branching Workflow
- `feature/v1`: Active feature development branch where new modules are implemented.
- `develop`: Integration branch where feature branches are merged and tested together.
- `main`: Testing & certification branch. Merged from `develop` once prototype is complete for quality assurance.
- `master`: Production release branch. Merged from `main` strictly after certification is verified and deemed rock-solid.

---

## 📖 Key Documentation
- [memory.md](file:///c:/Coding/LabBiz/memory.md) — Persistent project context, domain rules, and architecture specs
- [task_checklist.md](file:///c:/Coding/LabBiz/task_checklist.md) — Complete roadmap and implementation checklist
