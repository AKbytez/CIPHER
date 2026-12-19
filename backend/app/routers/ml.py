from fastapi import APIRouter, HTTPException

from app.database.connection import SessionLocal

from app.models.alert import Alert

from app.ml.data_preparation import prepare_ml_dataset

from app.ml.prediction import (
    predict_authentication_anomalies
)

from app.services.alert_service import process_detection


router = APIRouter(
    prefix="/api/ml",
    tags=["Machine Learning"]
)


@router.post("/analyze")
def analyze_authentication_events():

    """
    Analyse authentication events using Isolation Forest
    and generate persistent ML-based security alerts.
    """

    db = SessionLocal()

    try:

        print("\n[CIPHER ML] Starting authentication analysis...")

        # --------------------------------------------------
        # STEP 1: FETCH EVENTS AND GENERATE FEATURES
        # --------------------------------------------------

        features_df = prepare_ml_dataset()

        if features_df.empty:

            return {
                "message": "No authentication events available",
                "total_observations": 0,
                "anomalies_detected": 0,
                "alerts_created": 0,
                "alerts_updated": 0,
                "alerts_unchanged": 0,
                "results": []
            }

        # --------------------------------------------------
        # STEP 2: RUN ISOLATION FOREST PREDICTIONS
        # --------------------------------------------------

        results_df = predict_authentication_anomalies(
            features_df
        )

        anomalies_df = results_df[
            results_df["is_anomaly"]
        ]

        # --------------------------------------------------
        # STEP 3: PROCESS ML ANOMALIES
        # --------------------------------------------------

        alerts_created = 0
        alerts_updated = 0
        alerts_unchanged = 0

        for _, row in anomalies_df.iterrows():

            source_ip = str(row["source_ip"])

            time_window = row["time_window"].isoformat()

            failed_count = int(
                row["failed_login_count"]
            )

            successful_count = int(
                row["successful_login_count"]
            )

            anomaly_score = float(
                row["anomaly_score"]
            )

            # Determine application-level severity.
            # This is a heuristic, not an ML prediction.

            if failed_count >= 10 or anomaly_score <= -0.05:

                severity = "high"

            else:

                severity = "medium"

            # Construct ML detection

            detection = {

                "rule_id": "CIPHER-ML-001",

                "rule_name": "Unusual Authentication Behaviour Detected",

                "source_ip": source_ip,

                "event_id": int(row["event_id"]),

                "severity": severity,

                "dedup_key": (
                    f"CIPHER-ML-001:"
                    f"{source_ip}:"
                    f"{time_window}"
                ),

                "description": (
                    f"Isolation Forest identified unusual authentication "
                    f"behaviour from source IP {source_ip}. "
                    f"The observed five-minute window contained "
                    f"{failed_count} failed login attempts and "
                    f"{successful_count} successful login attempts. "
                    f"The anomaly score was {anomaly_score:.5f}."
                ),

                "recommendation": (
                    "Investigate the source IP and review the associated "
                    "authentication events. Verify whether the activity "
                    "is legitimate before taking defensive action."
                )

            }

            # Reuse the existing alert processing system

            result = process_detection(
                db,
                detection
            )

            if result == "created":

                alerts_created += 1

            elif result == "updated":

                alerts_updated += 1

            elif result == "unchanged":

                alerts_unchanged += 1

        # --------------------------------------------------
        # STEP 4: COMMIT ALERTS
        # --------------------------------------------------

        db.commit()

        # --------------------------------------------------
        # STEP 5: PREPARE PREDICTION RESULTS
        # --------------------------------------------------

        results = []

        for _, row in results_df.iterrows():

            results.append({

                "source_ip": str(row["source_ip"]),

                "time_window": row["time_window"].isoformat(),

                "event_id": int(row["event_id"]),

                "failed_login_count": int(
                    row["failed_login_count"]
                ),

                "successful_login_count": int(
                    row["successful_login_count"]
                ),

                "unique_usernames": int(
                    row["unique_usernames"]
                ),

                "failure_ratio": float(
                    row["failure_ratio"]
                ),

                "prediction": row["ml_result"],

                "is_anomaly": bool(
                    row["is_anomaly"]
                ),

                "anomaly_score": float(
                    row["anomaly_score"]
                )

            })

        # --------------------------------------------------
        # STEP 6: RETURN SUMMARY
        # --------------------------------------------------

        print(
            f"[CIPHER ML] Analysis completed. "
            f"Anomalies: {len(anomalies_df)}, "
            f"Alerts created: {alerts_created}"
        )

        return {

            "message": "ML authentication analysis completed",

            "total_observations": len(results_df),

            "anomalies_detected": len(anomalies_df),

            "normal_observations": (
                len(results_df) - len(anomalies_df)
            ),

            "alerts_created": alerts_created,

            "alerts_updated": alerts_updated,

            "alerts_unchanged": alerts_unchanged,

            "results": results

        }

    except FileNotFoundError as error:

        db.rollback()

        raise HTTPException(
            status_code=503,
            detail=str(error)
        )

    except Exception as error:

        db.rollback()

        print(
            f"[CIPHER ML] Analysis failed: {error}"
        )

        raise HTTPException(
            status_code=500,
            detail="ML analysis failed. Check backend logs."
        )

    finally:

        db.close()