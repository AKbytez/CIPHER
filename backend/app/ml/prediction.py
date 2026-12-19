from pathlib import Path

import joblib
import pandas as pd


# --------------------------------------------------
# 1. MODEL CONFIGURATION
# --------------------------------------------------

MODEL_PATH = (
    Path(__file__).resolve().parent
    / "models"
    / "isolation_forest.joblib"
)


# --------------------------------------------------
# 2. LOAD TRAINED MODEL
# --------------------------------------------------

def load_trained_model():

    """
    Load the previously trained Isolation Forest model.
    """

    if not MODEL_PATH.exists():

        raise FileNotFoundError(
            f"CIPHER ML model not found: {MODEL_PATH}"
        )

    saved_data = joblib.load(MODEL_PATH)

    model = saved_data["model"]

    feature_columns = saved_data["feature_columns"]

    return model, feature_columns


# --------------------------------------------------
# 3. PREDICT AUTHENTICATION ANOMALIES
# --------------------------------------------------

def predict_authentication_anomalies(
    features_df: pd.DataFrame
):

    """
    Analyse authentication behavioural features
    using the trained Isolation Forest model.

    Prediction:
         1 = Normal
        -1 = Anomaly

    decision_function:
        Lower values indicate more anomalous behaviour.
    """

    if features_df.empty:

        return pd.DataFrame()

    model, feature_columns = load_trained_model()

    # Validate required features

    missing_columns = [
        column
        for column in feature_columns
        if column not in features_df.columns
    ]

    if missing_columns:

        raise ValueError(
            f"Missing required ML features: {missing_columns}"
        )

    # Extract only the numerical features
    # used during model training

    X = features_df[feature_columns].copy()

    # Ensure numerical values

    X = X.apply(
        pd.to_numeric,
        errors="raise"
    )

    # Reject missing or infinite values

    if not X.map(
        lambda value: pd.notna(value) and abs(value) != float("inf")
    ).all().all():

        raise ValueError(
            "ML input contains missing or infinite values."
        )

    # Generate predictions

    predictions = model.predict(X)

    # Generate anomaly scores

    anomaly_scores = model.decision_function(X)

    # Preserve original metadata

    results = features_df.copy()

    results["ml_prediction"] = predictions

    results["is_anomaly"] = (
        predictions == -1
    )

    results["anomaly_score"] = anomaly_scores

    results["ml_result"] = results["is_anomaly"].map({

        True: "anomaly",

        False: "normal"

    })

    return results


# --------------------------------------------------
# 4. LOCAL TEST
# --------------------------------------------------

if __name__ == "__main__":

    from app.ml.synthetic_data import (
        generate_synthetic_dataset
    )

    print("\n[CIPHER ML] Loading trained model...")

    model, feature_columns = load_trained_model()

    print("[CIPHER ML] Model loaded successfully.")

    print(
        f"[CIPHER ML] Features expected: {len(feature_columns)}"
    )

    # Generate sample observations for testing

    dataset = generate_synthetic_dataset()

    sample_data = dataset.drop(
        columns=["label"]
    ).head(15)

    print("\n[CIPHER ML] Running anomaly predictions...")

    results = predict_authentication_anomalies(
        sample_data
    )

    print("\n========== ML PREDICTION RESULTS ==========\n")

    print(
        results[
            [
                "failed_login_count",
                "successful_login_count",
                "unique_usernames",
                "failure_ratio",
                "ml_result",
                "anomaly_score"
            ]
        ].to_string(index=False)
    )

    print("\n========== PREDICTION SUMMARY ==========\n")

    print(
        "Total observations:",
        len(results)
    )

    print(
        "Normal observations:",
        (~results["is_anomaly"]).sum()
    )

    print(
        "Anomalies detected:",
        results["is_anomaly"].sum()
    )