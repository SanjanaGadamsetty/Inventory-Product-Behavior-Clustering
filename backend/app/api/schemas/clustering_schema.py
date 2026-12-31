from pydantic import BaseModel


class ClusteringRequest(BaseModel):
    algorithm: str = "kmeans"
    n_clusters: int = 3


class ClusteringResponse(BaseModel):
    status: str
    total_products: int
    algorithm: str
    n_clusters: int