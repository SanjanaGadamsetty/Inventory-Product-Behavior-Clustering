from fastapi import FastAPI

from .api.routes import dataset, clustering, evaluation, products, reports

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


app.include_router(clustering.router)
app.include_router(dataset.router)
app.include_router(evaluation.router)
app.include_router(products.router)
app.include_router(reports.router)