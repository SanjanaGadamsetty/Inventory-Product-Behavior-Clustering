from sklearn.metrics import (
    silhouette_score,
    davies_bouldin_score,
    calinski_harabasz_score
)


def evaluate_clustering(X_scaled, labels):

    # Remove noise points (used in DBSCAN)
    valid_indices = labels != -1

    X_valid = X_scaled[valid_indices]
    labels_valid = labels[valid_indices]

    n_clusters = len(set(labels_valid))

    # Check whether evaluation is possible
    if n_clusters < 2 or n_clusters >= len(labels_valid):
        return {
            "silhouette_score": None,
            "davies_bouldin_score": None,
            "calinski_harabasz_score": None
        }

    scores = {
        "silhouette_score": round(
            silhouette_score(X_valid, labels_valid), 4
        ),

        "davies_bouldin_score": round(
            davies_bouldin_score(X_valid, labels_valid), 4
        ),

        "calinski_harabasz_score": round(
            calinski_harabasz_score(X_valid, labels_valid), 4
        )
    }

    return scores