# We're mapping the existing security_events table from the database, not creating a second table.

from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    String,
    Text,
    JSON,
    CheckConstraint,
    text
)
from sqlalchemy.dialects.postgresql import INET

from app.database.connection import Base


class SecurityEvent(Base):

    __tablename__ = "security_events"

    __table_args__ = (
        CheckConstraint(
            "severity IN ('info', 'low', 'medium', 'high', 'critical')",
            name="security_events_severity_check"
        ),
    )

    id = Column(BigInteger, primary_key=True, index=True)

    event_time = Column(DateTime(timezone=True), nullable=False)

    ingested_at = Column(
        DateTime(timezone=True),
        server_default=text("CURRENT_TIMESTAMP")
    )

    source_type = Column(String(30), nullable=False)

    source_name = Column(String(255))

    event_type = Column(String(100), nullable=False)

    severity = Column(String(20), server_default=text("'info'"))

    source_ip = Column(INET)

    destination_ip = Column(INET)

    username = Column(String(255))

    message = Column(Text)

    raw_data = Column(JSON, server_default=text("'{}'::json"))