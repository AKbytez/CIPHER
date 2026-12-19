from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    DateTime,
    ForeignKey,
    func
)

from sqlalchemy.orm import relationship

from app.database.connection import Base


class Alert(Base):

    __tablename__ = "alerts"

    id = Column(BigInteger, primary_key=True, index=True)

    rule_id = Column(String(50), nullable=False, index=True)

    dedup_key = Column(
    String(255),
    nullable=True,
    index=True
    )

    title = Column(String(255), nullable=False)

    description = Column(Text, nullable=False)

    severity = Column(
        String(20),
        nullable=False,
        default="medium"
    )

    source_ip = Column(String(45), nullable=True)

    event_id = Column(
        BigInteger,
        ForeignKey("security_events.id"),
        nullable=False
    )

    status = Column(
        String(30),
        nullable=False,
        default="new"
    )

    recommendation = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    # Relationship with the original security event
    event = relationship("SecurityEvent")