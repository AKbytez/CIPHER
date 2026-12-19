import numpy as np
import pandas as pd


FEATURE_COLUMNS = [
    "failed_login_count",
    "successful_login_count",
    "unique_usernames",
    "unique_destination_ips",
    "unique_destination_ports",
    "total_login_events",
    "unique_source_ips_per_username",
    "failure_ratio"
]


def generate_normal_data(n_samples=1000, random_state=42):

    """
    Generate diverse normal authentication behaviour.

    Includes:
    - Successful authentication
    - Occasional failed login attempts
    - Failed attempts without successful authentication
    - Multiple users sharing an IP
    """

    rng = np.random.default_rng(random_state)

    # Generate failed login counts.
    # Most normal observations have relatively few failures.

    failed = rng.poisson(
        lam=1.5,
        size=n_samples
    )

    # Generate successful login counts.

    successful = rng.poisson(
        lam=5,
        size=n_samples
    )

    # Introduce normal observations with no successful login.
    # This is important for matching our current database.

    no_success_mask = rng.random(n_samples) < 0.30

    successful[no_success_mask] = 0

    # Limit occasional failures in normal observations.

    failed = np.minimum(failed, 4)

    usernames = rng.integers(
        1, 4,
        size=n_samples
    )

    destination_ips = rng.integers(
        1, 3,
        size=n_samples
    )

    destination_ports = rng.integers(
        1, 3,
        size=n_samples
    )

    source_ips_per_username = rng.integers(
        1, 3,
        size=n_samples
    )

    total = failed + successful

    failure_ratio = np.divide(
        failed,
        total,
        out=np.zeros(n_samples, dtype=float),
        where=total != 0
    )

    df = pd.DataFrame({

        "failed_login_count": failed,

        "successful_login_count": successful,

        "unique_usernames": usernames,

        "unique_destination_ips": destination_ips,

        "unique_destination_ports": destination_ports,

        "total_login_events": total,

        "unique_source_ips_per_username": source_ips_per_username,

        "failure_ratio": failure_ratio,

        "label": 1

    })

    return df


def generate_bruteforce_data(n_samples, rng):

    """
    Simulate brute-force authentication behaviour.
    """

    failed = rng.integers(
        10, 41,
        size=n_samples
    )

    successful = rng.integers(
        0, 3,
        size=n_samples
    )

    total = failed + successful

    return pd.DataFrame({

        "failed_login_count": failed,

        "successful_login_count": successful,

        "unique_usernames": rng.integers(
            1, 3, size=n_samples
        ),

        "unique_destination_ips": rng.integers(
            1, 3, size=n_samples
        ),

        "unique_destination_ports": rng.integers(
            1, 3, size=n_samples
        ),

        "total_login_events": total,

        "unique_source_ips_per_username": rng.integers(
            1, 3, size=n_samples
        ),

        "failure_ratio": failed / total,

        "label": -1

    })


def generate_password_spraying_data(n_samples, rng):

    """
    Simulate password spraying behaviour.

    One source IP targets many different accounts.
    """

    failed = rng.integers(
        8, 31,
        size=n_samples
    )

    successful = rng.integers(
        0, 3,
        size=n_samples
    )

    total = failed + successful

    return pd.DataFrame({

        "failed_login_count": failed,

        "successful_login_count": successful,

        "unique_usernames": rng.integers(
            5, 21, size=n_samples
        ),

        "unique_destination_ips": rng.integers(
            1, 3, size=n_samples
        ),

        "unique_destination_ports": rng.integers(
            1, 3, size=n_samples
        ),

        "total_login_events": total,

        "unique_source_ips_per_username": rng.integers(
            1, 3, size=n_samples
        ),

        "failure_ratio": failed / total,

        "label": -1

    })


def generate_distributed_access_data(n_samples, rng):

    """
    Simulate unusual account access from multiple IPs.
    """

    failed = rng.integers(
        5, 21,
        size=n_samples
    )

    successful = rng.integers(
        1, 6,
        size=n_samples
    )

    total = failed + successful

    return pd.DataFrame({

        "failed_login_count": failed,

        "successful_login_count": successful,

        "unique_usernames": rng.integers(
            1, 4, size=n_samples
        ),

        "unique_destination_ips": rng.integers(
            1, 4, size=n_samples
        ),

        "unique_destination_ports": rng.integers(
            1, 4, size=n_samples
        ),

        "total_login_events": total,

        "unique_source_ips_per_username": rng.integers(
            4, 16, size=n_samples
        ),

        "failure_ratio": failed / total,

        "label": -1

    })


def generate_synthetic_dataset(
    normal_samples=1000,
    brute_force_samples=50,
    password_spraying_samples=50,
    distributed_access_samples=50,
    random_state=42
):

    """
    Generate a combined synthetic authentication dataset.

    Labels:
        1  = Normal
       -1  = Anomaly
    """

    rng = np.random.default_rng(random_state)

    normal_df = generate_normal_data(
        n_samples=normal_samples,
        random_state=random_state
    )

    brute_force_df = generate_bruteforce_data(
        brute_force_samples,
        rng
    )

    password_spraying_df = generate_password_spraying_data(
        password_spraying_samples,
        rng
    )

    distributed_access_df = generate_distributed_access_data(
        distributed_access_samples,
        rng
    )

    dataset = pd.concat(
        [
            normal_df,
            brute_force_df,
            password_spraying_df,
            distributed_access_df
        ],
        ignore_index=True
    )

    dataset = dataset.sample(
        frac=1,
        random_state=random_state
    ).reset_index(drop=True)

    return dataset


if __name__ == "__main__":

    dataset = generate_synthetic_dataset()

    print("\n========== CIPHER SYNTHETIC DATASET ==========\n")

    print(dataset.head(15).to_string(index=False))

    print("\n========== DATASET SHAPE ==========\n")

    print(dataset.shape)

    print("\n========== CLASS DISTRIBUTION ==========\n")

    print(
        dataset["label"]
        .value_counts()
        .rename({
            1: "Normal",
            -1: "Anomaly"
        })
    )

    print("\n========== FEATURE STATISTICS ==========\n")

    print(
        dataset[FEATURE_COLUMNS].describe()
    )

    print("\n========== ANOMALY DISTRIBUTION ==========\n")

    print(
        "Normal observations:",
        (dataset["label"] == 1).sum()
    )

    print(
        "Anomalous observations:",
        (dataset["label"] == -1).sum()
    )