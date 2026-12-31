
from fastapi import APIRouter, HTTPException, Query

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
def evaluate_algorithm(
    algorithm: str = "kmeans",
    n_clusters: int = Query(default=3, ge=2, le=8),
    linkage: str = Query(default="ward"),
    eps: float = Query(default=1.5, ge=0.1, le=10),
    min_samples: int = Query(default=5, ge=1, le=100),
):

    try:
        df = load_dataset()
        X_scaled, scaler = preprocess_features(df)

        if algorithm == "kmeans":
            result = run_kmeans(X_scaled, n_clusters=n_clusters)

        elif algorithm == "agglomerative":
            if linkage not in {"ward", "complete", "average", "single"}:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid linkage.",
                )
            result = run_agglomerative(
                X_scaled,
                n_clusters=n_clusters,
                linkage=linkage,
            )

        elif algorithm == "dbscan":
            result = run_dbscan(
                X_scaled,
                eps=eps,
                min_samples=min_samples,
            )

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
            "noise_points": result.get("n_noise", 0),
            "evaluation_scores": scores
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
