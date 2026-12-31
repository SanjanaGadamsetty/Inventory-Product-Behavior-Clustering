from sklearn.cluster import KMeans


def run_kmeans(X_scaled, n_clusters=3):

    model = KMeans(
        n_clusters=n_clusters,
        random_state=42,
        n_init=10
    )

    labels = model.fit_predict(X_scaled)

    return {
        "labels": labels,
        "model": model,
        "n_clusters": n_clusters,
        "cluster_centers": model.cluster_centers_
    }

