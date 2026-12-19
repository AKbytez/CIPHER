
from sqlalchemy.orm import Session

from app.models.security_event import SecurityEvent
from app.models.alert import Alert

from app.detection.rules import (
    DETECTION_RULES,
    detect_failed_login_burst,
    detect_multiple_account_attempts,
    detect_success_after_failed_logins,
    detect_targeted_account_bruteforce
)


# --------------------------------------------------
# SEVERITY PRIORITY
# --------------------------------------------------

SEVERITY_LEVELS = {
    "info": 1,
    "low": 2,
    "medium": 3,
    "high": 4,
    "critical": 5
}


# --------------------------------------------------
# GENERATE DEDUPLICATION KEY
# --------------------------------------------------

def generate_dedup_key(detection):
    """
    Generate a unique grouping key for each detection type.
    """

    # Allow detection engines to provide
    # their own custom deduplication key.

    if detection.get("dedup_key"):
        return detection["dedup_key"]

    rule_id = detection["rule_id"]
    source_ip = detection.get("source_ip")

    # CIPHER-001 and CIPHER-002:
    # Individual event detection

    if rule_id in ["CIPHER-001", "CIPHER-002"]:
        return f"{rule_id}:EVENT:{detection['event_id']}"

    # CIPHER-003 and CIPHER-004:
    # Group by source IP

    if rule_id in ["CIPHER-003", "CIPHER-004"]:
        return f"{rule_id}:{source_ip}"

    # CIPHER-005:
    # Group by successful login event

    if rule_id == "CIPHER-005":
        return f"{rule_id}:EVENT:{detection['event_id']}"

    # CIPHER-006:
    # Group by source IP and targeted username

    if rule_id == "CIPHER-006":

        username = detection.get("username")

        # Fallback in case username is not provided
        # directly by the detection rule.

        if not username:
            description = detection.get("description", "")

            if "account '" in description:
                username = description.split(
                    "account '", 1
                )[1].split("'", 1)[0]

        username = (username or "unknown").lower()

        return f"{rule_id}:{source_ip}:{username}"

    # Fallback for future detection rules

    return f"{rule_id}:{source_ip}:{detection.get('event_id')}"


# --------------------------------------------------
# PROCESS INDIVIDUAL DETECTION
# --------------------------------------------------

def process_detection(db, detection):
    """
    Create a new alert or update an existing alert.

    Returns:
        created   -> New alert created.
        updated   -> Existing alert information changed.
        unchanged -> Existing alert found, no changes needed.
    """

    dedup_key = generate_dedup_key(detection)

    # Find an existing unresolved alert
    # using its deduplication key.

    existing_alert = db.query(Alert).filter(
        Alert.dedup_key == dedup_key,
        Alert.status != "resolved"
    ).first()

    # --------------------------------------------------
    # EXISTING ALERT FOUND
    # --------------------------------------------------

    if existing_alert:

        changes_made = False

        # Update description only if changed.

        if existing_alert.description != detection["description"]:

            existing_alert.description = detection["description"]
            changes_made = True

        # Update event ID only if changed.

        if existing_alert.event_id != detection.get("event_id"):

            existing_alert.event_id = detection.get("event_id")
            changes_made = True

        # Update recommendation only if changed.

        if existing_alert.recommendation != detection.get("recommendation"):

            existing_alert.recommendation = detection.get("recommendation")
            changes_made = True

        # Escalate severity, but never downgrade it.

        current_severity = SEVERITY_LEVELS.get(
            existing_alert.severity, 0
        )

        new_severity = SEVERITY_LEVELS.get(
            detection["severity"], 0
        )

        if new_severity > current_severity:

            existing_alert.severity = detection["severity"]
            changes_made = True

        # Return the correct processing result.

        if changes_made:
            return "updated"

        return "unchanged"

    # --------------------------------------------------
    # NO EXISTING UNRESOLVED ALERT
    # CREATE A NEW ALERT
    # --------------------------------------------------

    new_alert = Alert(
        rule_id=detection["rule_id"],
        dedup_key=dedup_key,
        title=detection["rule_name"],
        description=detection["description"],
        severity=detection["severity"],
        source_ip=detection.get("source_ip"),
        event_id=detection.get("event_id"),
        status="new",
        recommendation=detection.get("recommendation")
    )

    db.add(new_alert)

    return "created"


# --------------------------------------------------
# GENERATE ALERTS
# --------------------------------------------------

def generate_alerts(db: Session):

    events = db.query(SecurityEvent).all()

    alerts_created = 0
    alerts_updated = 0
    alerts_unchanged = 0
    alerts_skipped = 0

    # --------------------------------------------------
    # HELPER FUNCTION FOR COUNTING RESULTS
    # --------------------------------------------------

    def update_counters(result):

        nonlocal alerts_created
        nonlocal alerts_updated
        nonlocal alerts_unchanged
        nonlocal alerts_skipped

        if result == "created":
            alerts_created += 1

        elif result == "updated":
            alerts_updated += 1

        elif result == "unchanged":
            alerts_unchanged += 1

        else:
            alerts_skipped += 1

    # --------------------------------------------------
    # CIPHER-001 AND CIPHER-002
    # INDIVIDUAL EVENT DETECTION
    # --------------------------------------------------

    for event in events:

        for rule in DETECTION_RULES:

            detection = rule(event)

            if not detection:
                continue

            result = process_detection(
                db,
                {
                    **detection,
                    "event_id": event.id
                }
            )

            update_counters(result)

    # --------------------------------------------------
    # CIPHER-003
    # FAILED LOGIN EVENT CORRELATION
    # --------------------------------------------------

    correlated_detections = detect_failed_login_burst(events)

    for detection in correlated_detections:

        result = process_detection(db, detection)

        update_counters(result)

    # --------------------------------------------------
    # CIPHER-004
    # MULTIPLE ACCOUNT LOGIN ATTEMPTS
    # --------------------------------------------------

    account_detections = detect_multiple_account_attempts(events)

    for detection in account_detections:

        result = process_detection(db, detection)

        update_counters(result)

    # --------------------------------------------------
    # CIPHER-005
    # SUCCESSFUL LOGIN AFTER REPEATED FAILURES
    # --------------------------------------------------

    login_detections = detect_success_after_failed_logins(events)

    for detection in login_detections:

        result = process_detection(db, detection)

        update_counters(result)

    # --------------------------------------------------
    # CIPHER-006
    # TARGETED ACCOUNT BRUTE-FORCE DETECTION
    # --------------------------------------------------

    bruteforce_detections = detect_targeted_account_bruteforce(events)

    for detection in bruteforce_detections:

        result = process_detection(db, detection)

        update_counters(result)

    # --------------------------------------------------
    # SAVE ALL DATABASE CHANGES
    # --------------------------------------------------

    db.commit()

    # --------------------------------------------------
    # RETURN DETECTION SUMMARY
    # --------------------------------------------------

    return {
        "message": "Detection scan completed",
        "total_events_scanned": len(events),
        "alerts_created": alerts_created,
        "alerts_updated": alerts_updated,
        "alerts_unchanged": alerts_unchanged,
        "duplicate_alerts_skipped": alerts_skipped
    }