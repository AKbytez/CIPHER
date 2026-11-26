from fastapi import APIRouter

router = APIRouter()


@router.get("/")
def home():
    return {
        "message": "Welcome to CIPHER!",
        "status": "Backend is running successfully"
    }


@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "CIPHER"
    }