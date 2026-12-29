import pandas as pd

REQUIRED_COLUMNS = [
    "sku_id",
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]

NUMERIC_COLUMNS = [
    "sales_frequency_month",
    "average_monthly_demand",
    "demand_variability_cv",
    "supplier_lead_time_days",
    "stockout_events_12m",
    "storage_volume_litres"
]


def validate_dataset(df):

    errors = []

    # 1. Check required columns
    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in df.columns
    ]

    if missing_columns:
        errors.append(
            f"Missing columns: {missing_columns}"
        )
        return errors

    # 2. Check empty dataset
    if len(df) < 2:
        errors.append(
            "Dataset must contain at least 2 products."
        )

    # 3. Check missing values
    if df[REQUIRED_COLUMNS].isnull().any().any():
        errors.append(
            "Dataset contains missing values."
        )

    # 4. Check duplicate SKU IDs
    if df["sku_id"].duplicated().any():
        errors.append(
            "Duplicate SKU IDs found."
        )

    # 5. Check numeric data types
    for column in NUMERIC_COLUMNS:
        if not pd.api.types.is_numeric_dtype(df[column]):
            errors.append(
                f"{column} must contain numeric values."
            )

    # 6. Check negative values
    for column in NUMERIC_COLUMNS:
        if pd.api.types.is_numeric_dtype(df[column]):
            if (df[column] < 0).any():
                errors.append(
                    f"{column} contains negative values."
                )

    return errors