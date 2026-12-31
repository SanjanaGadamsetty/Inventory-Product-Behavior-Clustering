
from sklearn.cluster import DBSCAN

def run_dbscan(X_scaled, eps=1.5, min_samples=5):
    model = DBSCAN(
        eps=eps,
        min_samples=min_samples
    )

    labels = model.fit_predict(X_scaled)

    return {
        "model": model,
        "labels": labels,
        "n_clusters": len(set(labels)) - (1 if -1 in labels else 0),
        "n_noise": list(labels).count(-1)
    }
