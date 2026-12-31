
from fastapi import APIRouter, HTTPException

from ...services.dataset_service import load_dataset
from ...ml.preprocessing import preprocess_features
from ...ml.algorithms.kmeans import run_kmeans
from ...ml.algorithms.agglomerative import run_agglomerative
from ...ml.algorithms.dbscan import run_dbscan

router = APIRouter(
    prefix="/api/clustering",
    tags=["Clustering"]
)


@router.get("/")
def clustering_home():

    return {
        "message": "Clustering API is working"
    }


@router.post("/run")
def run_clustering(n_clusters: int = 3):

    try:
        # Load dataset
        df = load_dataset()

        # Preprocess features
        X_scaled, scaler = preprocess_features(df)

        # Run K-Means
        result = run_kmeans(X_scaled, n_clusters)

        # Return results
        return {
            "status": "success",
            "algorithm": "K-Means",
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "cluster_labels": result["labels"].tolist()
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.post("/run/agglomerative")
def run_agglomerative_clustering(
    n_clusters: int = 3,
    linkage: str = "ward"
):

    try:
        # Load dataset
        df = load_dataset()

        # Preprocess features
        X_scaled, scaler = preprocess_features(df)

        # Run Agglomerative Clustering
        result = run_agglomerative(
            X_scaled,
            n_clusters,
            linkage
        )

        return {
            "status": "success",
            "algorithm": "Agglomerative",
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "linkage": result["linkage"],
            "cluster_labels": result["labels"].tolist()
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )



@router.post("/run/dbscan")
def run_dbscan_clustering(
    eps: float = 1.5,
    min_samples: int = 5
):

    try:
        # Load dataset
        df = load_dataset()

        # Preprocess features
        X_scaled, scaler = preprocess_features(df)

        # Run DBSCAN
        result = run_dbscan(
            X_scaled,
            eps=eps,
            min_samples=min_samples
        )

        return {
            "status": "success",
            "algorithm": "DBSCAN",
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "noise_points": result["n_noise"],
            "cluster_labels": result["labels"].tolist()
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
