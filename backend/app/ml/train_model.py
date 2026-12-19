import os
import joblib
import pandas as pd

from sklearn.ensemble import IsolationForest
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    accuracy_score
)

from app.ml.synthetic_data import (
    generate_synthetic_dataset,
    FEATURE_COLUMNS
)


# --------------------------------------------------
# 1. MODEL CONFIGURATION
# --------------------------------------------------

RANDOM_STATE = 42

CONTAMINATION = 0.05

MODEL_DIRECTORY = "app/ml/models"

MODEL_PATH = os.path.join(
    MODEL_DIRECTORY,
    "isolation_forest.joblib"
)


# --------------------------------------------------
# 2. GENERATE DATASET
# --------------------------------------------------

def load_dataset():

    print("\n[CIPHER ML] Generating synthetic dataset...")

    dataset = generate_synthetic_dataset()

    print(
        f"[CIPHER ML] Total observations: {len(dataset)}"
    )

    return dataset


# --------------------------------------------------
# 3. PREPARE TRAINING AND TESTING DATA
# --------------------------------------------------

def prepare_train_test_data(dataset):

    print("\n[CIPHER ML] Preparing training and testing data...")

    # Separate normal and anomalous observations

    normal_data = dataset[
        dataset["label"] == 1
    ]

    anomaly_data = dataset[
        dataset["label"] == -1
    ]

    # Use only normal observations for training

    X_train, X_normal_test = train_test_split(
        normal_data[FEATURE_COLUMNS],
        test_size=0.20,
        random_state=RANDOM_STATE
    )

    # Keep anomalies completely separate from training

    X_test = pd.concat(
        [
            X_normal_test,
            anomaly_data[FEATURE_COLUMNS]
        ],
        ignore_index=True
    )

    # Evaluation labels

    y_test = pd.Series(
        [1] * len(X_normal_test)
        +
        [-1] * len(anomaly_data)
    )

    print(
        f"[CIPHER ML] Training observations: {len(X_train)}"
    )

    print(
        f"[CIPHER ML] Normal testing observations: "
        f"{len(X_normal_test)}"
    )

    print(
        f"[CIPHER ML] Anomalous testing observations: "
        f"{len(anomaly_data)}"
    )

    print(
        f"[CIPHER ML] Total testing observations: {len(X_test)}"
    )

    return X_train, X_test, y_test


# --------------------------------------------------
# 4. TRAIN ISOLATION FOREST
# --------------------------------------------------

def train_isolation_forest(X_train):

    print("\n[CIPHER ML] Training Isolation Forest...")

    model = IsolationForest(

        n_estimators=200,

        contamination=CONTAMINATION,

        max_samples="auto",

        random_state=RANDOM_STATE,

        n_jobs=-1

    )

    model.fit(X_train)

    print("[CIPHER ML] Model training completed.")

    return model


# --------------------------------------------------
# 5. EVALUATE MODEL
# --------------------------------------------------

def evaluate_model(model, X_test, y_test):

    print("\n[CIPHER ML] Evaluating model...")

    predictions = model.predict(X_test)

    # Isolation Forest:
    #  1  = Normal
    # -1  = Anomaly

    print("\n========== CONFUSION MATRIX ==========\n")

    print(
        confusion_matrix(
            y_test,
            predictions,
            labels=[1, -1]
        )
    )

    print("\n========== CLASSIFICATION REPORT ==========\n")

    print(
        classification_report(
            y_test,
            predictions,
            labels=[1, -1],
            target_names=[
                "Normal",
                "Anomaly"
            ],
            zero_division=0
        )
    )

    print("\n========== MODEL SUMMARY ==========\n")

    print(
        "Accuracy:",
        round(
            accuracy_score(y_test, predictions),
            4
        )
    )

    print(
        "Actual anomalies:",
        (y_test == -1).sum()
    )

    print(
        "Detected anomalies:",
        (predictions == -1).sum()
    )

    print(
        "False positives:",
        (
            (y_test == 1)
            &
            (predictions == -1)
        ).sum()
    )

    print(
        "False negatives:",
        (
            (y_test == -1)
            &
            (predictions == 1)
        ).sum()
    )

    return predictions


# --------------------------------------------------
# 6. SAVE TRAINED MODEL
# --------------------------------------------------

def save_model(model):

    print("\n[CIPHER ML] Saving trained model...")

    os.makedirs(
        MODEL_DIRECTORY,
        exist_ok=True
    )

    joblib.dump(
        {
            "model": model,
            "feature_columns": FEATURE_COLUMNS
        },
        MODEL_PATH
    )

    print(
        f"[CIPHER ML] Model saved successfully: {MODEL_PATH}"
    )


# --------------------------------------------------
# 7. MAIN EXECUTION
# --------------------------------------------------

def main():

    print("\n========================================")
    print("       CIPHER ML TRAINING PIPELINE")
    print("========================================")

    dataset = load_dataset()

    X_train, X_test, y_test = (
        prepare_train_test_data(dataset)
    )

    model = train_isolation_forest(
        X_train
    )

    evaluate_model(
        model,
        X_test,
        y_test
    )

    save_model(model)

    print("\n========================================")
    print("       CIPHER ML TRAINING FINISHED")
    print("========================================")


if __name__ == "__main__":

    main()