import pandas as pd
from pathlib import Path

from ..utils.validators import validate_dataset


PROJECT_ROOT = Path(__file__).resolve().parents[3]

DATASET_PATH = (
    PROJECT_ROOT
    / "dataset"
    / "raw"
    / "10_inventory_product_behavior.csv"
)


def load_dataset():

    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            "Inventory dataset was not found."
        )

    df = pd.read_csv(DATASET_PATH)

    errors = validate_dataset(df)

    if errors:
        raise ValueError(errors)

    return df


def get_dataset_summary():

    df = load_dataset()

    summary = {
        "total_products": len(df),
        "total_features": len(df.columns),
        "columns": df.columns.tolist(),
        "missing_values": df.isnull().sum().to_dict(),
        "data_types": df.dtypes.astype(str).to_dict()
    }

    return summary