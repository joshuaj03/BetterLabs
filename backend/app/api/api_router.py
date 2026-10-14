from fastapi import APIRouter
from app.api.endpoints import departments, parameters, tests, doctors, seed

api_router = APIRouter()

api_router.include_router(departments.router, prefix="/departments", tags=["Departments"])
api_router.include_router(parameters.router, prefix="/parameters", tags=["Test Parameters"])
api_router.include_router(tests.router, prefix="/tests", tags=["Lab Tests"])
api_router.include_router(doctors.router, prefix="/doctors", tags=["Doctors"])
api_router.include_router(seed.router, prefix="/seed", tags=["Seed Data"])

