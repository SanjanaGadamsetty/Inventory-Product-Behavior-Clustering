from sklearn.metrics.pairwise import cosine_similarity


def find_similar_products(X_scaled, product_index, top_n=5):
    if top_n < 1:
        raise ValueError("top_n must be at least 1.")

    if product_index < 0 or product_index >= len(X_scaled):
        raise ValueError("product_index is out of range.")

    # Calculate similarity between products
    similarity_matrix = cosine_similarity(X_scaled)

    # Get similarity scores for the selected product
    similarity_scores = similarity_matrix[product_index]

    # Sort products by similarity score
    similar_indices = similarity_scores.argsort()[::-1]

    # Remove the selected product itself
    similar_indices = similar_indices[similar_indices != product_index]

    # Select top similar products
    top_indices = similar_indices[:top_n]

    return [
        {
            "product_index": int(index),
            "similarity_score": round(
                float(similarity_scores[index]), 4
            )
        }
        for index in top_indices
    ]