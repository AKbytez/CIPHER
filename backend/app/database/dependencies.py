# We'll build a reusable database layer so every API endpoint can access PostgreSQL without repeatedly writing connection code.
# Whenever an API endpoint needs the database:
# - SessionLocal() creates a database session.
# - yield db provides that session to the endpoint.
# - db.close() closes the session after the request finishes, including when an error occurs.
# This is called a database dependency in FastAPI.

from app.database.connection import SessionLocal

def get_db():
    db = SessionLocal()

    try:
        yield db

    finally:
        db.close()