
from fastapi import APIRouter, HTTPException

from ...services.dataset_service import load_dataset
from ...ml.preprocessing import preprocess_features
from ...ml.algorithms.kmeans import run_kmeans
from ...ml.interpretation import generate_cluster_profiles

router = APIRouter(
    prefix="/api/reports",
    tags=["Reports"]
)


@router.get("/cluster-profiles")
def get_cluster_profiles():

    try:
        df = load_dataset()

        X_scaled, scaler = preprocess_features(df)

        result = run_kmeans(X_scaled)

        profiles = generate_cluster_profiles(
            df,
            result["labels"]
        )

        return {
            "status": "success",
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "cluster_profiles": profiles.to_dict(
                orient="index"
            )
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
