from io import BytesIO

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from app.main import app


client = TestClient(app)


def test_health_and_product_api():
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "healthy"}

    products = client.get("/api/products/")
    assert products.status_code == 200
    body = products.json()
    assert body["total_products"] == 3500
    assert len(body["products"]) == body["total_products"]
    assert body["products"][0]["sku_id"]


def test_default_clustering_and_evaluation():
    clustering = client.post("/api/clustering/run?n_clusters=3")
    assert clustering.status_code == 200
    cluster_body = clustering.json()
    assert cluster_body["n_clusters"] == 3
    assert len(cluster_body["cluster_labels"]) == 3500

    evaluation = client.get("/api/evaluation/run?algorithm=kmeans&n_clusters=3")
    assert evaluation.status_code == 200
    eval_body = evaluation.json()
    assert eval_body["n_clusters"] == 3
    assert isinstance(eval_body["evaluation_scores"]["silhouette_score"], float)


def test_supported_custom_algorithms_and_invalid_linkage():
    agglomerative = client.post(
        "/api/clustering/run/agglomerative?n_clusters=4&linkage=average"
    )
    assert agglomerative.status_code == 200
    assert agglomerative.json()["n_clusters"] == 4
    assert len(agglomerative.json()["cluster_labels"]) == 3500

    dbscan = client.post(
        "/api/clustering/run/dbscan?eps=2&min_samples=8"
    )
    assert dbscan.status_code == 200
    assert len(dbscan.json()["cluster_labels"]) == 3500

    invalid = client.get(
        "/api/evaluation/run?algorithm=agglomerative&linkage=invalid"
    )
    assert invalid.status_code == 400


def test_csv_xlsx_and_pdf_exports():
    csv_response = client.get(
        "/api/reports/export?report_type=overview&format=csv"
    )
    assert csv_response.status_code == 200
    assert "text/csv" in csv_response.headers["content-type"]
    assert b"Inventory Analysis Report" in csv_response.content

    xlsx_response = client.get(
        "/api/reports/export?report_type=groups&format=xlsx&group=2"
    )
    assert xlsx_response.status_code == 200
    workbook = load_workbook(BytesIO(xlsx_response.content), read_only=True)
    assert "Behaviour Groups" in workbook.sheetnames

    pdf_response = client.get(
        "/api/reports/export?report_type=insights&format=pdf"
    )
    assert pdf_response.status_code == 200
    assert pdf_response.content.startswith(b"%PDF")


def test_invalid_and_empty_export_requests():
    invalid = client.get(
        "/api/reports/export?report_type=unknown&format=csv"
    )
    assert invalid.status_code == 400

    no_match = client.get(
        "/api/reports/export?report_type=products&format=csv&sku_search=NOT_A_REAL_SKU"
    )
    assert no_match.status_code == 404
