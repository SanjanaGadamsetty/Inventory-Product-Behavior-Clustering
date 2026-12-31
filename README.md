# 📦 Inventory Product Behavior Clustering

Not every product sells the same way. Some move every day, some sit on the shelf for weeks, and some run out when you least expect it. This project groups products with similar behaviour, so that inventory planners can think about each group differently instead of using one restocking rule for everything.

Built as part of the Big Bucks Innovation Machine Learning Internship (Project 10).

## What you can do with it

- **See the big picture** on a dashboard of cluster sizes and average behaviour
- **Look up any SKU** to find its cluster and five most similar products
- **Try different methods** (K-Means, Agglomerative, DBSCAN) and change their settings
- **Compare quality** using Silhouette, Davies-Bouldin and Calinski-Harabasz scores
- **Download** cluster assignments and profiles as CSV

## The data

`dataset/raw/10_inventory_product_behavior.csv` has 3,500 products. Six features are used for clustering:

| Column | Meaning |
|---|---|
| `sales_frequency_month` | How often the product sells in a month |
| `average_monthly_demand` | Average demand per month |
| `demand_variability_cv` | How unpredictable the demand is |
| `supplier_lead_time_days` | Days the supplier takes to deliver |
| `stockout_events_12m` | Stockouts in the last 12 months |
| `storage_volume_litres` | Storage space per product |

`sku_id` is used only to identify products, never as a model input. Features are standardised before clustering.

## Tech stack

- **Backend:** Python, FastAPI, pandas, scikit-learn
- **Frontend:** React, TypeScript, Vite
- **Analysis:** Jupyter notebooks

## Getting started

You need Python 3.11 or newer and Node.js 18 or newer. The commands below are for Windows PowerShell.

**1. Clone the repository**

```powershell
git clone https://github.com/SanjanaGadamsetty/Inventory-Product-Behavior-Clustering.git
cd Inventory-Product-Behavior-Clustering
```

**2. Start the backend**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install fastapi uvicorn pandas scikit-learn
.\.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

API docs are at `http://localhost:8000/docs`.

**3. Start the frontend** (in a second terminal, from the project folder)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/dataset/summary` | Columns, types and missing values |
| GET | `/api/products/` | All products |
| GET | `/api/products/{sku_id}/similar` | Similar products |
| POST | `/api/clustering/run` | K-Means |
| POST | `/api/clustering/run/agglomerative` | Agglomerative |
| POST | `/api/clustering/run/dbscan` | DBSCAN |
| GET | `/api/evaluation/run?algorithm=kmeans` | Quality scores |
| GET | `/api/reports/cluster-profiles` | Average values per cluster |

## Project structure

```
backend/     FastAPI app and ML code
frontend/    React dashboard
dataset/     Raw CSV data
notebooks/   EDA, preprocessing and model comparison
docs/        Project documentation
```

## Please keep in mind

- The data is **synthetic**. Results do not describe real products or real business performance.
- Clusters are a starting point for human judgement. The system never places purchase orders.
- The API has no authentication, so run it locally only.

## Contributors

- [Sanjana Gadamsetty](https://github.com/SanjanaGadamsetty)
- [Ashwandhika R](https://github.com/Ashwandhika-R)
- [Avanthika I](https://github.com/avanthikai1607-stack)