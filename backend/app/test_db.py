from sqlalchemy import text
from app.database.connection import engine


def fetch_security_events():
    try:
        with engine.connect() as connection:

            result = connection.execute(
                text("""
                    SELECT
                        id,
                        event_type,
                        severity,
                        source_ip,
                        username,
                        message
                    FROM security_events
                    ORDER BY id;
                """)
            )

            events = result.fetchall()

            print("\nCIPHER SECURITY EVENTS")
            print("-" * 60)

            for event in events:
                print(f"ID: {event.id}")
                print(f"Event: {event.event_type}")
                print(f"Severity: {event.severity}")
                print(f"Source IP: {event.source_ip}")
                print(f"Username: {event.username}")
                print(f"Message: {event.message}")
                print("-" * 60)

            print(f"Total events retrieved: {len(events)}")

    except Exception as error:
        print("Failed to retrieve security events!")
        print("Error:", error)


if __name__ == "__main__":
    fetch_security_events()