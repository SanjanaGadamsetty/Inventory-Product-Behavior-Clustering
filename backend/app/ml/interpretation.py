import pandas as pd


def generate_cluster_profiles(df, labels):

    # Create a copy of the dataset
    profile_df = df.copy()

    # Add cluster labels
    profile_df["cluster"] = labels

    # Select numerical features
    numerical_columns = [
        "sales_frequency_month",
        "average_monthly_demand",
        "demand_variability_cv",
        "supplier_lead_time_days",
        "stockout_events_12m",
        "storage_volume_litres"
    ]

    # Calculate average values for each cluster
    profiles = profile_df.groupby("cluster")[numerical_columns].mean()

    # Round values
    profiles = profiles.round(2)

    # Return cluster profiles
    return profiles