from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import system

app = FastAPI(
    title="CIPHER API",
    description="AI-powered Cybersecurity Monitoring Platform",
    version="1.0.0"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(system.router)