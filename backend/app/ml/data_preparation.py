# This file will act as the bridge between our PostgreSQL database and the ML feature-engineering component we created in the feature_engineering.py file.
import pandas as pd

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal

from app.ml.feature_engineering import create_authentication_features


def fetch_security_events(db: Session) -> pd.DataFrame:
    """
    Fetch authentication-related security events
    from the PostgreSQL database.
    """

    query = text("""
        SELECT
            id,
            event_time,
            event_type,
            source_ip,
            destination_ip,
            username,
            raw_data
        FROM security_events
        WHERE event_type IN ('failed_login', 'successful_login')
        ORDER BY event_time ASC
    """)

    result = db.execute(query)

    events = result.mappings().all()

    return pd.DataFrame(events)


def prepare_ml_dataset() -> pd.DataFrame:
     # 1.prepare_ml_dataset() Opens a database session.
    # 2. Retrieves authentication events.
    # 3. Passes those events to our feature-engineering function.
    # 4. Returns the processed dataset.
    # It also closes the database session in finally, ensuring that the connection is released even if an error occurs.
    
    """
    Fetch security events and convert them
    into machine learning features.
    """

    db = SessionLocal()

    try:

        print("\n[CIPHER ML] Fetching authentication events...")

        events_df = fetch_security_events(db)

        print(f"[CIPHER ML] Events retrieved: {len(events_df)}")

        if events_df.empty:
            print("[CIPHER ML] No authentication events found.")
            return pd.DataFrame()

        print("[CIPHER ML] Creating behavioural features...")

        features_df = create_authentication_features(events_df)

        print(
            f"[CIPHER ML] Feature observations generated: "
            f"{len(features_df)}"
        )

        return features_df

    except Exception as error:

        print(f"[CIPHER ML] Data preparation failed: {error}")

        raise

    finally:

        db.close()


if __name__ == "__main__":

    dataset = prepare_ml_dataset() 
   
    print("\n========== CIPHER ML DATASET ==========\n")

    if not dataset.empty:

        print(dataset.to_string(index=False))

        print("\n========== DATASET INFORMATION ==========\n")

        print(dataset.info())

        print("\n========== DATASET STATISTICS ==========\n")

        print(dataset.describe())

    else:

        print("No dataset available.")