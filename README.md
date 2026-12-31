# Inventory Product Behaviour Clustering

A complete inventory analysis application that helps users understand product demand, stock shortages, supplier delivery times, and storage patterns.

The application turns inventory data into easy-to-understand behaviour groups. It also includes product search, insights, reports, CSV/Excel/PDF exports, and an optional advanced analysis section.

> This project uses a synthetic starter dataset. It is designed for learning and demonstration, not real purchasing decisions.

## What the application includes

- **Overview** - A simple summary of products, behaviour groups, stock shortages, and demand changes.
- **Products** - Search products, apply filters, sort the table, and open a detailed product view.
- **Behaviour Groups** - Compare similar inventory patterns and see which products belong to each group.
- **Insights** - Review demand, stock, supplier delivery, and behaviour-group observations.
- **Reports** - Create inventory summaries and download CSV, Excel, or PDF reports.
- **Advanced Analysis** - Compare technical grouping methods and analysis settings.

## Technology

| Area | Technology |
|---|---|
| Backend | Python, FastAPI |
| Data and analysis | pandas, scikit-learn |
| Frontend | React, TypeScript, Vite |
| Reports | CSV, openpyxl, ReportLab |
| Exploration | Jupyter notebooks |

## Requirements

Before starting, install:

- Python 3.11 or newer
- Node.js 18 or newer
- npm

## Quick start on Windows

Open **PowerShell** in the project folder.

### 1. Create the Python environment

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

If `py -3.12` is unavailable, use your installed Python version:

```powershell
py -3.11 -m venv .venv
```

### 2. Start the backend

Keep the Python environment active, then run:

```powershell
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

The backend will be available at:

- Application: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

### 3. Start the frontend

Open a second PowerShell window in the project folder:

```powershell
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:5173.

The frontend sends `/api` requests to the backend running on port `8000`.

## Available application sections

| Section | Purpose |
|---|---|
| Overview | See the overall inventory picture |
| Products | Search and inspect individual products |
| Behaviour Groups | Compare similar product patterns |
| Insights | Review calculated inventory patterns |
| Reports | Preview and download analysis reports |
| Advanced Analysis | Configure and compare grouping methods |

## Inventory data

The application reads:

```text
dataset/raw/10_inventory_product_behavior.csv
```

It contains 3,500 products and the following inventory fields:

| Field | Simple meaning |
|---|---|
| Product ID | A unique identifier for each product |
| Average Monthly Demand | The typical demand for the product each month |
| Monthly Sales Frequency | How frequently sales occur each month |
| Demand Variability | How noticeably demand changes over time |
| Supplier Delivery Time | Approximately how many days delivery takes |
| Stock Shortage Events | Recorded periods when stock was unavailable |
| Storage Volume | The volume occupied by the product |

## Main API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/dataset/summary` | Inventory data summary |
| `GET` | `/api/products/` | Product list |
| `GET` | `/api/products/{product_id}/similar` | Similar products |
| `POST` | `/api/clustering/run?n_clusters=3` | Identify three behaviour groups |
| `POST` | `/api/clustering/run/agglomerative?n_clusters=3` | Run an alternative grouping method |
| `POST` | `/api/clustering/run/dbscan?eps=1.5&min_samples=5` | Run the DBSCAN grouping method |
| `GET` | `/api/evaluation/run?algorithm=kmeans` | View grouping comparison measures |
| `GET` | `/api/reports/cluster-profiles` | View behaviour-group averages |
| `GET` | `/api/reports/export` | Download a CSV, Excel, or PDF report |

## Running reports

Reports can be downloaded from the **Reports** page.

Supported formats:

- **CSV** - Simple spreadsheet-compatible data
- **Excel** - A workbook with separate summary, group, product, and insight sheets
- **PDF** - A readable report for printing or sharing

Reports can include:

- Inventory overview
- Behaviour-group details
- Product-level details
- Calculated inventory insights

## Running tests

Backend tests:

```powershell
cd backend
py -m pytest -q
```

Frontend build:

```powershell
cd frontend
npm run build
```

## Project structure

```text
backend/
  app/
    api/routes/       API endpoints
    ml/               Grouping and evaluation logic
    services/         Inventory data services
  tests/              Backend integration tests

frontend/
  src/
    pages/            Application pages
    api.ts            API functions and shared formatting
    App.tsx           Navigation and page routing
    styles.css        Shared application styling

dataset/
  raw/                Inventory CSV file

docs/                 Project documentation
notebooks/            Data and analysis notebooks
```

## Understanding the results

Behaviour groups describe patterns in the available inventory data. They do not prove cause or predict future outcomes.

Products in the same behaviour group may still differ. Insights and attention signals should be used for further review, not as automatic purchasing recommendations.

## Documentation

Additional project documents are available in [docs](docs):

- [Project overview](docs/project_overview.md)
- [Methodology](docs/methodology.md)
- [Dataset dictionary](docs/dataset_dictionary.md)
- [API documentation](docs/api_documentation.md)
- [Findings](docs/findings.md)
