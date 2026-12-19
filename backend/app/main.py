import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import system, events
from app.routers import detection
from app.routers import alerts
from app.routers import dashboard
from app.routers import ml


app = FastAPI(
    title="CIPHER API",
    description="AI-powered Cybersecurity Monitoring Platform",
    version="1.0.0"
)


# Allowed frontend origins
allowed_origins = [
    "http://localhost:3000",
]

# Add deployed Vercel frontend URL through environment variable
vercel_url = os.getenv("FRONTEND_URL")

if vercel_url:
    allowed_origins.append(vercel_url.rstrip("/"))


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers
app.include_router(system.router)
app.include_router(events.router)
app.include_router(detection.router)
app.include_router(alerts.router)
app.include_router(dashboard.router)
app.include_router(ml.router)