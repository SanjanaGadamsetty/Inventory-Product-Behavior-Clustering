
from fastapi import APIRouter, HTTPException, Query

from ...services.dataset_service import load_dataset
from ...ml.preprocessing import preprocess_features
from ...ml.similarity import find_similar_products

router = APIRouter(
    prefix="/api/products",
    tags=["Products"]
)


@router.get("/")
def get_products():

    try:
        df = load_dataset()

        return {
            "status": "success",
            "total_products": len(df),
            "products": df.to_dict(orient="records")
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/{sku_id}/similar")
def get_similar_products(
    sku_id: str,
    top_n: int = Query(default=5, ge=1)
):

    try:
        df = load_dataset()

        matching_indices = df.index[
            df["sku_id"].astype(str) == sku_id
        ].tolist()

        if not matching_indices:
            raise HTTPException(
                status_code=404,
                detail="Product not found."
            )

        product_index = matching_indices[0]

        X_scaled, _ = preprocess_features(df)

        similar = find_similar_products(
            X_scaled,
            product_index,
            top_n
        )

        results = []

        for item in similar:
            product = df.iloc[item["product_index"]].to_dict()

            results.append({
                "product": product,
                "similarity_score": item["similarity_score"]
            })

        return {
            "status": "success",
            "sku_id": sku_id,
            "similar_products": results
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
