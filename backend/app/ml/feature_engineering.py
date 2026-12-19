import pandas as pd
import numpy as np


def create_authentication_features(events_df: pd.DataFrame) -> pd.DataFrame:

    """
    Convert raw authentication events into numerical
    behavioural features for machine learning.

    One observation represents one source IP
    within a five-minute time window.
    """

    if events_df.empty:
        return pd.DataFrame()

    df = events_df.copy()

    # Keep authentication events only
    df = df[
        df["event_type"].isin(
            ["failed_login", "successful_login"]
        )
    ].copy()

    if df.empty:
        return pd.DataFrame()

    # Normalize timestamps to UTC
    df["event_time"] = pd.to_datetime(
        df["event_time"],
        utc=True
    )

    # Normalize IP addresses
    df["source_ip"] = df["source_ip"].astype("string")
    df["destination_ip"] = df["destination_ip"].astype("string")

    # Extract destination port
    df["destination_port"] = df["raw_data"].apply(
        lambda data: data.get("port")
        if isinstance(data, dict)
        else None
    )

    df["destination_port"] = pd.to_numeric(
        df["destination_port"],
        errors="coerce"
    )

    # Handle missing usernames
    df["username"] = (
        df["username"]
        .fillna("unknown")
        .astype(str)
        .str.lower()
    )

    # Create five-minute windows
    df["time_window"] = (
        df["event_time"].dt.floor("5min")
    )

    # Calculate unique source IPs per username
    # within each five-minute window
    account_ip_counts = (
        df.groupby(
            ["username", "time_window"]
        )["source_ip"]
        .nunique()
        .rename("unique_source_ips_per_username")
        .reset_index()
    )

    # Attach account-level information to events
    df = df.merge(
        account_ip_counts,
        on=["username", "time_window"],
        how="left"
    )

    # Group by source IP and time window
    grouped = df.groupby(
        ["source_ip", "time_window"]
    )

    # Calculate IP-level behavioural features
    features = grouped.agg(
        event_id=(
        "id",
        "max"
         ),

        failed_login_count=(
            "event_type",
            lambda x: (x == "failed_login").sum()
        ),

        successful_login_count=(
            "event_type",
            lambda x: (x == "successful_login").sum()
        ),

        unique_usernames=(
            "username",
            "nunique"
        ),

        unique_destination_ips=(
            "destination_ip",
            "nunique"
        ),

        unique_destination_ports=(
            "destination_port",
            "nunique"
        ),

        total_login_events=(
            "event_type",
            "count"
        ),

        unique_source_ips_per_username=(
            "unique_source_ips_per_username",
            "max"
        )

    ).reset_index()

    # Calculate failure ratio
    features["failure_ratio"] = np.where(
        features["total_login_events"] > 0,

        features["failed_login_count"] /
        features["total_login_events"],

        0
    )

    # Fill missing numerical values
    numerical_columns = features.select_dtypes(
        include=["number"]
    ).columns

    features[numerical_columns] = (
        features[numerical_columns].fillna(0)
    )

    return features