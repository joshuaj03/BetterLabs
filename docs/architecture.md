# 📐 BetterLab — Technical Architecture & Design

## 1. System Overview
BetterLab is designed for dual deployment:
1. **Single-PC Deployment (Immediate):** Runs on Windows 7 / 10 / 11 with 1-click execution.
2. **Multi-PC Network Deployment (Phase 2):** Main PC acts as the server; secondary workstation(s) connect via local network (LAN) by opening the browser to `http://<server-ip>:8000`.

---

## 2. Core Components

```
┌────────────────────────────────────────────────────────┐
│                      Client Station                    │
│   ┌────────────────────────────────────────────────┐   │
│   │  React + TypeScript + Ant Design Frontend      │   │
│   │  - Keyboard-first billing workflow             │   │
│   │  - Parameter & Result entry table              │   │
│   │  - Report viewers & print triggers             │   │
│   └───────────────────────┬────────────────────────┘   │
└───────────────────────────┼────────────────────────────┘
                            │ REST API (JSON)
┌───────────────────────────▼────────────────────────────┐
│                    Host Server Station                 │
│   ┌────────────────────────────────────────────────┐   │
│   │  FastAPI Backend (Python 3.8+)                 │   │
│   │  - Bill Number Generator (yyyydddd)            │   │
│   │  - Result validation & abnormal flagging       │   │
│   │  - PDF Report Engine (WeasyPrint / ReportLab)  │   │
│   │  - Excel Data Exporter (OpenPyXL / Pandas)     │   │
│   │  - Audit Logger & Backup Manager               │   │
│   └───────────────────────┬────────────────────────┘   │
│                           │ SQLAlchemy 2.0 ORM         │
│   ┌───────────────────────▼────────────────────────┐   │
│   │  Relational Database Engine                    │   │
│   │  (PostgreSQL / Client-Server Relational DB)    │   │
│   └────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────┘
```

---

## 3. Key Design Patterns
- **Bill Number Generation:** Guaranteed uniqueness using transactional sequence counter (`yyyydddd`, resets every Jan 1).
- **Abnormal Highlighting:** Numeric and range parsing to flag out-of-bound values in red on both UI and printed reports.
- **Printing Architecture:** Dedicated CSS `@media print` rules and pixel-perfect PDF rendering to ensure consistent printouts regardless of browser or printer driver.
