
from fastapi import APIRouter, HTTPException

from ...services.dataset_service import load_dataset
from ...ml.preprocessing import preprocess_features
from ...ml.evaluation import evaluate_clustering
from ...ml.algorithms.kmeans import run_kmeans
from ...ml.algorithms.agglomerative import run_agglomerative
from ...ml.algorithms.dbscan import run_dbscan

router = APIRouter(
    prefix="/api/evaluation",
    tags=["Evaluation"]
)


@router.get("/run")
def evaluate_algorithm(algorithm: str = "kmeans"):

    try:
        df = load_dataset()
        X_scaled, scaler = preprocess_features(df)

        if algorithm == "kmeans":
            result = run_kmeans(X_scaled)

        elif algorithm == "agglomerative":
            result = run_agglomerative(X_scaled)

        elif algorithm == "dbscan":
            result = run_dbscan(X_scaled)

        else:
            raise HTTPException(
                status_code=400,
                detail="Invalid algorithm."
            )

        scores = evaluate_clustering(
            X_scaled,
            result["labels"]
        )

        return {
            "status": "success",
            "algorithm": algorithm,
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "evaluation_scores": scores
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
