from fastapi import FastAPI

from .api.routes import dataset

app = FastAPI(
    title="Inventory Product Behavior Clustering API",
    description="API for clustering inventory products based on their behaviour.",
    version="1.0.0"
)


@app.get("/")
def home():

    return {
        "message": "Inventory Product Behavior Clustering API",
        "status": "running"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


app.include_router(dataset.router)