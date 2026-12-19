from app.database.connection import engine, Base

# Import models so SQLAlchemy registers their tables
from app.models.security_event import SecurityEvent
from app.models.alert import Alert

Base.metadata.create_all(bind=engine)

print("CIPHER database tables created successfully!")