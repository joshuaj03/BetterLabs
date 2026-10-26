from fastapi import APIRouter
from app.api.endpoints import departments, parameters, tests, doctors, patients, bills, results, employees, audit, seed, backups, settings, reports, reminders, system, print_templates, auth, roles

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & RBAC"])
api_router.include_router(roles.router, prefix="/roles", tags=["Roles & Profiles"])
api_router.include_router(departments.router, prefix="/departments", tags=["Departments"])
api_router.include_router(parameters.router, prefix="/parameters", tags=["Test Parameters"])
api_router.include_router(tests.router, prefix="/tests", tags=["Lab Tests"])
api_router.include_router(doctors.router, prefix="/doctors", tags=["Doctors"])
api_router.include_router(patients.router, prefix="/patients", tags=["Patients"])
api_router.include_router(bills.router, prefix="/bills", tags=["Billing"])
api_router.include_router(results.router, prefix="/results", tags=["Test Results"])
api_router.include_router(employees.router, prefix="/employees", tags=["Employees"])
api_router.include_router(backups.router, prefix="/backups", tags=["Backups"])
api_router.include_router(settings.router, prefix="/settings", tags=["Settings"])
api_router.include_router(reports.router, prefix="/reports", tags=["Reports & Analytics"])
api_router.include_router(reminders.router, prefix="/reminders", tags=["Reminders & QC"])
api_router.include_router(system.router, prefix="/system", tags=["System & Updates"])
api_router.include_router(print_templates.router, prefix="/print-templates", tags=["Print Templates"])
api_router.include_router(audit.router, prefix="/audit", tags=["Activity Monitor"])
api_router.include_router(seed.router, prefix="/seed", tags=["Seed Data"])


