
from sklearn.cluster import AgglomerativeClustering


def run_agglomerative(X_scaled, n_clusters=3, linkage="ward"):

    model = AgglomerativeClustering(
        n_clusters=n_clusters,
        linkage=linkage
    )

    labels = model.fit_predict(X_scaled)

    return {
        "model": model,
        "labels": labels,
        "n_clusters": n_clusters,
        "linkage": linkage
    }
