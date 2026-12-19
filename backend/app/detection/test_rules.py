from app.database.connection import SessionLocal
from app.models.security_event import SecurityEvent

from app.detection.rules import DETECTION_RULES


def test_detection_rules():

    db = SessionLocal()

    try:

        events = db.query(SecurityEvent).all()

        for event in events:

            print(f"\nChecking Event ID: {event.id}")
            print(f"Event Type: {event.event_type}")

            detected = False

            for rule in DETECTION_RULES:

                result = rule(event)

                if result:

                    detected = True

                    print("\nTHREAT DETECTED!")
                    print("Rule ID:", result["rule_id"])
                    print("Rule:", result["rule_name"])
                    print("Severity:", result["severity"])
                    print("Source IP:", result["source_ip"])
                    print("Description:", result["description"])

            if not detected:
                print("No matching detection rule.")

    finally:
        db.close()


if __name__ == "__main__":
    test_detection_rules()