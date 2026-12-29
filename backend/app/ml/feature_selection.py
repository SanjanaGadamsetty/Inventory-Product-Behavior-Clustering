FEATURES = [
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]


def select_features(df):

    missing_features = [
        feature
        for feature in FEATURES
        if feature not in df.columns
    ]

    if missing_features:
        raise ValueError(
            f"Missing required features: {missing_features}"
        )

    X = df[FEATURES].copy()

    return X