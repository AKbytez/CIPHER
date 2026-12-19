import os
from pathlib import Path
from dotenv import load_dotenv


# Locate the backend directory
BASE_DIR = Path(__file__).resolve().parents[2]

# Load local environment variables
# Existing system environment variables take priority
load_dotenv(BASE_DIR / ".env")


# Database configuration
DATABASE_URL = os.getenv("DATABASE_URL")

# Existing local PostgreSQL configuration
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD")

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "CIPHER_DB")


# Validate configuration
if not DATABASE_URL and not DB_PASSWORD:
    raise ValueError(
        "Database configuration missing. "
        "Set DATABASE_URL or configure DB_PASSWORD in backend/.env."
    )