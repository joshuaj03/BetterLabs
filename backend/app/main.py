"""BetterLab FastAPI Application Entrypoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="BetterLab API",
    description="Backend API for BetterLab - Medical Laboratory Management System",
    version="1.0.0",
)

# Enable CORS for local web & desktop frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    """Health check endpoint to verify server status."""
    return {
        "status": "healthy",
        "system": "BetterLab",
        "version": "1.0.0",
    }
