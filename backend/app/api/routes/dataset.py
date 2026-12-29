from fastapi import APIRouter, HTTPException

from ...services.dataset_service import (
    get_dataset_summary
)

router = APIRouter(
    prefix="/api/dataset",
    tags=["Dataset"]
)


@router.get("/summary")
def dataset_summary():

    try:
        summary = get_dataset_summary()

        return {
            "status": "success",
            "data": summary
        }

    except FileNotFoundError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve dataset summary."
        )