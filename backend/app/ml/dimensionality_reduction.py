from sklearn.decomposition import PCA


def reduce_dimensions(X_scaled, n_components=2):

    # Create PCA model
    pca = PCA(n_components=n_components)

    # Reduce the number of features
    X_reduced = pca.fit_transform(X_scaled)

    return {
        "reduced_data": X_reduced,
        "explained_variance": pca.explained_variance_ratio_,
        "total_variance": sum(pca.explained_variance_ratio_)
    }