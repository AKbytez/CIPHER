# CIPHER Detection Rules
# The detection process now has two execution styles:
# Rule	                    Detection approach
# CIPHER-001	Examines an individual event's failed-login attempt count
# CIPHER-002	Examines an individual event for suspicious web-request patterns
# CIPHER-003	Analyses multiple failed-login records grouped by source IP
from datetime import datetime, timedelta, timezone

FAILED_LOGIN_THRESHOLD = 5

def detect_repeated_failed_logins(event):
    if event.event_type != "failed_login":
        return None

    raw_data = event.raw_data or {}
    attempts = raw_data.get("attempts", 0)

    if attempts >= FAILED_LOGIN_THRESHOLD:
        # Preserve critical severity when the original event is critical.
        severity = (
            "critical"
            if event.severity == "critical"
            else "high"
        )

        return {
            "rule_id": "CIPHER-001",
            "rule_name": "Repeated Failed Login Attempts",
            "severity": severity,
            "source_ip": str(event.source_ip) if event.source_ip else None,
            "username": event.username,
            "description": (
                f"{attempts} failed login attempts detected "
                f"for user {event.username or 'unknown'}."
            ),
            "recommendation": (
                "Investigate the source IP, review authentication logs, "
                "and verify whether the login attempts are legitimate."
            )
        }

    return None


def detect_suspicious_requests(event):
    if event.event_type != "suspicious_request":
        return None

    message = (event.message or "").lower()

    suspicious_patterns = [
        "sql injection",
        "union select",
        "or 1=1",
        "drop table",
        "sleep("
    ]

    matched_patterns = [
        pattern for pattern in suspicious_patterns
        if pattern in message
    ]

    if matched_patterns:
        return {
            "rule_id": "CIPHER-002",
            "rule_name": "Suspicious Web Request",
            "severity": "high",
            "source_ip": str(event.source_ip) if event.source_ip else None,
            "username": event.username,
            "description": (
                "A potentially malicious web request pattern was detected."
            ),
            "matched_patterns": matched_patterns,
            "recommendation": (
                "Inspect the original HTTP request, validate input handling, "
                "and investigate the source IP."
            )
        }

    return None



# This function takes a list of events, not an individual event. That's because it needs to compare multiple database records.
def detect_failed_login_burst(events):
    time_window = datetime.now(timezone.utc) - timedelta(minutes=5)

    failed_logins = [
        event for event in events
        if event.event_type == "failed_login"
        and event.source_ip is not None
        and event.event_time >= time_window
    ]

    # Group failed login events by source IP.
    events_by_ip = {}

    for event in failed_logins:
        ip = str(event.source_ip)

        if ip not in events_by_ip:
            events_by_ip[ip] = []

        events_by_ip[ip].append(event)

    detections = []

    for ip, ip_events in events_by_ip.items():
        attempts = len(ip_events)

        if attempts >= 5:
            latest_event = max(
                ip_events,
                key=lambda event: event.event_time
            )

            severity = "critical" if attempts >= 10 else "high"

            detections.append({
                "rule_id": "CIPHER-003",
                "rule_name": "Multiple Failed Login Events from Same IP",
                "severity": severity,
                "source_ip": ip,
                "event_id": latest_event.id,
                "description": (
                    f"{attempts} failed login events detected "
                    f"from IP {ip} within 5 minutes."
                ),
                "recommendation": (
                    "Investigate the source IP, review authentication "
                    "logs, and consider temporarily restricting "
                    "suspicious login activity."
                )
            })

    return detections

def detect_multiple_account_attempts(events):
    time_window = datetime.now(timezone.utc) - timedelta(minutes=5)

    failed_logins = [
        event for event in events
        if event.event_type == "failed_login"
        and event.source_ip is not None
        and event.username
        and event.event_time >= time_window
    ]

    events_by_ip = {}

    for event in failed_logins:
        ip = str(event.source_ip)

        if ip not in events_by_ip:
            events_by_ip[ip] = []

        events_by_ip[ip].append(event)

    detections = []

    for ip, ip_events in events_by_ip.items():
        usernames = {
            event.username.lower()
            for event in ip_events
        }

        account_count = len(usernames)

        if account_count >= 5:
            latest_event = max(
                ip_events,
                key=lambda event: event.event_time
            )

            severity = (
                "critical"
                if account_count >= 10
                else "high"
            )

            detections.append({
                "rule_id": "CIPHER-004",
                "rule_name": "Multiple Account Login Attempts",
                "severity": severity,
                "source_ip": ip,
                "event_id": latest_event.id,
                "description": (
                    f"Failed login attempts targeting "
                    f"{account_count} different accounts "
                    f"detected from IP {ip} within 5 minutes."
                ),
                "recommendation": (
                    "Investigate the source IP, review the targeted "
                    "accounts, and check for coordinated login attacks."
                )
            })

    return detections

def detect_success_after_failed_logins(events):
    time_window = datetime.now(timezone.utc) - timedelta(minutes=5)

    # Consider only recent login events
    login_events = [
        event for event in events
        if event.event_type in ["failed_login", "successful_login"]
        and event.source_ip is not None
        and event.username
        and event.event_time >= time_window
    ]

    detections = []

    # Find successful login events
    successful_logins = [
        event for event in login_events
        if event.event_type == "successful_login"
    ]

    for success_event in successful_logins:

        # Find failed attempts for the same username and IP
        failed_attempts = [
            event for event in login_events
            if event.event_type == "failed_login"
            and event.source_ip == success_event.source_ip
            and event.username.lower() == success_event.username.lower()
            and event.event_time < success_event.event_time
            and event.event_time >= success_event.event_time - timedelta(minutes=5)
        ]

        failed_count = len(failed_attempts)

        if failed_count >= 3:

            severity = "critical" if failed_count >= 5 else "high"

            detections.append({
                "rule_id": "CIPHER-005",
                "rule_name": "Successful Login After Repeated Failures",
                "severity": severity,
                "source_ip": str(success_event.source_ip),
                "event_id": success_event.id,
                "description": (
                    f"A successful login for user "
                    f"{success_event.username} occurred after "
                    f"{failed_count} failed login attempts "
                    f"from IP {success_event.source_ip} "
                    f"within 5 minutes."
                ),
                "recommendation": (
                    "Investigate the successful login, verify the user's "
                    "identity, review authentication logs, and check "
                    "whether the account may have been compromised."
                )
            })

    return detections

def detect_targeted_account_bruteforce(events):
    time_window = datetime.now(timezone.utc) - timedelta(minutes=5)

    failed_logins = [
        event for event in events
        if event.event_type == "failed_login"
        and event.source_ip is not None
        and event.username
        and event.event_time >= time_window
    ]

    # Group events by source IP and username
    grouped_events = {}

    for event in failed_logins:
        key = (
            str(event.source_ip),
            event.username.lower()
        )

        if key not in grouped_events:
            grouped_events[key] = []

        grouped_events[key].append(event)

    detections = []

    for (ip, username), account_events in grouped_events.items():
        attempts = len(account_events)

        if attempts >= 5:
            latest_event = max(
                account_events,
                key=lambda event: event.event_time
            )

            if attempts >= 20:
                severity = "critical"
                classification = "Extreme brute-force activity"
            elif attempts >= 10:
                severity = "critical"
                classification = "Severe brute-force activity"
            else:
                severity = "high"
                classification = "Brute-force activity"

            detections.append({
                "rule_id": "CIPHER-006",
                "rule_name": "Targeted Account Brute-Force Detection",
                "severity": severity,
                "source_ip": ip,
                "username": username,
                "event_id": latest_event.id,
                "description": (
                    f"{classification}: {attempts} failed login "
                    f"attempts targeting account '{username}' "
                    f"from IP {ip} within 5 minutes."
                ),
                "recommendation": (
                    "Investigate the source IP and targeted account, "
                    "review authentication logs, and consider "
                    "temporary account protection measures."
                )
            })

    return detections

DETECTION_RULES = [
    detect_repeated_failed_logins,
    detect_suspicious_requests
]