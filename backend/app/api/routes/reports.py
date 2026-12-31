
from datetime import date
from io import BytesIO, StringIO
import csv

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ...services.dataset_service import load_dataset
from ...ml.preprocessing import preprocess_features
from ...ml.algorithms.kmeans import run_kmeans
from ...ml.interpretation import generate_cluster_profiles

router = APIRouter(
    prefix="/api/reports",
    tags=["Reports"]
)


METRIC_LABELS = {
    "sku_id": "SKU ID",
    "average_monthly_demand": "Average Monthly Demand",
    "sales_frequency_month": "Monthly Sales Frequency",
    "demand_variability_cv": "Demand Variability",
    "supplier_lead_time_days": "Supplier Delivery Time (days)",
    "stockout_events_12m": "Stock Shortage Events (12 months)",
    "storage_volume_litres": "Storage Volume (litres)",
}

INSIGHT_LABELS = {
    "high_demand_threshold": "Upper-quarter monthly demand threshold",
    "low_sales_threshold": "Lower-quarter sales-frequency threshold",
    "high_variability_threshold": "Upper-quarter demand-change threshold",
    "long_lead_threshold": "Upper-quarter supplier delivery-time threshold",
    "frequent_stockout_threshold": "Frequent stock-shortage threshold",
    "products_with_stockouts": "Products with recorded stock shortages",
    "high_demand_products": "Products with high monthly demand",
    "low_sales_products": "Products with low sales frequency",
    "high_variability_products": "Products with notable demand changes",
    "long_lead_products": "Products with long supplier delivery times",
    "frequent_stockout_products": "Products with frequent stock shortages",
    "long_lead_and_frequent_stockouts": "Products with long delivery times and frequent stock shortages",
}


def percentile(values, fraction):
    values = sorted(value for value in values if value is not None)
    if not values:
        return 0
    index = (len(values) - 1) * fraction
    lower = int(index)
    upper = min(lower + 1, len(values) - 1)
    if lower == upper:
        return values[lower]
    return values[lower] + (values[upper] - values[lower]) * (index - lower)


def clean_value(value):
    if value is None:
        return ""
    return value


def generate_insights(df, labels):
    work = df.copy()
    work["behaviour_group"] = labels

    high_demand = percentile(work["average_monthly_demand"].tolist(), 0.75)
    low_sales = percentile(work["sales_frequency_month"].tolist(), 0.25)
    high_variability = percentile(work["demand_variability_cv"].tolist(), 0.75)
    long_lead = percentile(work["supplier_lead_time_days"].tolist(), 0.75)
    frequent_stockouts = percentile(work["stockout_events_12m"].tolist(), 0.75)

    return {
        "high_demand_threshold": round(high_demand, 2),
        "low_sales_threshold": round(low_sales, 2),
        "high_variability_threshold": round(high_variability, 2),
        "long_lead_threshold": round(long_lead, 2),
        "frequent_stockout_threshold": round(frequent_stockouts, 2),
        "products_with_stockouts": int((work["stockout_events_12m"] > 0).sum()),
        "high_demand_products": int((work["average_monthly_demand"] >= high_demand).sum()),
        "low_sales_products": int((work["sales_frequency_month"] <= low_sales).sum()),
        "high_variability_products": int((work["demand_variability_cv"] >= high_variability).sum()),
        "long_lead_products": int((work["supplier_lead_time_days"] >= long_lead).sum()),
        "frequent_stockout_products": int(
            ((work["stockout_events_12m"] >= frequent_stockouts) &
             (work["stockout_events_12m"] > 0)).sum()
        ),
        "long_lead_and_frequent_stockouts": int(
            ((work["supplier_lead_time_days"] >= long_lead) &
             (work["stockout_events_12m"] >= frequent_stockouts) &
             (work["stockout_events_12m"] > 0)).sum()
        ),
    }


def build_report_data(report_type, group_filter=None, sku_search=None):
    df = load_dataset()
    X_scaled, _ = preprocess_features(df)
    result = run_kmeans(X_scaled)
    labels = result["labels"].tolist()
    work = df.copy()
    work["behaviour_group"] = labels

    if sku_search:
        work = work[
            work["sku_id"].astype(str).str.lower().str.contains(
                sku_search.lower().strip(),
                na=False,
            )
        ]
    if group_filter is not None:
        work = work[work["behaviour_group"] == group_filter]

    profiles = generate_cluster_profiles(df, result["labels"])
    cluster_profiles = profiles.to_dict(orient="index")
    overall = df[
        [
            "average_monthly_demand",
            "sales_frequency_month",
            "demand_variability_cv",
            "supplier_lead_time_days",
            "stockout_events_12m",
            "storage_volume_litres",
        ]
    ].mean(numeric_only=True).round(2).to_dict()
    insights = generate_insights(df, labels)

    group_rows = []
    for group_id in sorted(cluster_profiles):
        if group_filter is not None and int(group_id) != group_filter:
            continue
        group_profile = cluster_profiles[group_id]
        count = labels.count(int(group_id))
        group_rows.append({
            "group": int(group_id),
            "products": count,
            "percentage": round(count / len(df) * 100, 2) if df.shape[0] else 0,
            **{key: round(value, 2) if value is not None else None
               for key, value in group_profile.items()},
        })

    return {
        "report_type": report_type,
        "total_products": len(df),
        "selected_products": len(work),
        "n_clusters": result["n_clusters"],
        "products": work,
        "overall": overall,
        "group_rows": group_rows,
        "insights": insights,
    }


def csv_response(data, filename):
    buffer = StringIO()
    writer = csv.writer(buffer)

    report_type = data["report_type"]
    writer.writerow(["Inventory Analysis Report"])
    writer.writerow(["Generation date", date.today().isoformat()])
    writer.writerow([])

    if report_type == "overview":
        writer.writerow(["Inventory Overview"])
        writer.writerow(["Metric", "Value"])
        writer.writerow(["Total products analysed", data["total_products"]])
        writer.writerow(["Behaviour groups identified", data["n_clusters"]])
        writer.writerow(["Overall average monthly demand", data["overall"]["average_monthly_demand"]])
        writer.writerow(["Overall monthly sales frequency", data["overall"]["sales_frequency_month"]])
        writer.writerow(["Overall demand variability", data["overall"]["demand_variability_cv"]])
        writer.writerow(["Overall average supplier delivery time (days)", data["overall"]["supplier_lead_time_days"]])
        writer.writerow(["Overall average stock shortage events", data["overall"]["stockout_events_12m"]])
        writer.writerow(["Products with recorded stock shortages", data["insights"]["products_with_stockouts"]])
    elif report_type == "groups":
        writer.writerow(["Behaviour Group Report"])
        writer.writerow([
            "Behaviour Group",
            "Product Count",
            "Percentage",
            "Average Monthly Demand",
            "Monthly Sales Frequency",
            "Demand Variability",
            "Supplier Delivery Time (days)",
            "Stock Shortage Events (12 months)",
            "Storage Volume (litres)",
        ])
        for row in data["group_rows"]:
            writer.writerow([
                row["group"],
                row["products"],
                row["percentage"],
                row.get("average_monthly_demand"),
                row.get("sales_frequency_month"),
                row.get("demand_variability_cv"),
                row.get("supplier_lead_time_days"),
                row.get("stockout_events_12m"),
                row.get("storage_volume_litres"),
            ])
    elif report_type == "products":
        writer.writerow(["Product Details Report"])
        columns = ["sku_id", "average_monthly_demand", "sales_frequency_month",
                   "demand_variability_cv", "supplier_lead_time_days",
                   "stockout_events_12m", "storage_volume_litres", "behaviour_group"]
        writer.writerow([METRIC_LABELS.get(column, "Behaviour Group") for column in columns])
        for _, row in data["products"].iterrows():
            writer.writerow([clean_value(row[column]) for column in columns])
    else:
        writer.writerow(["Inventory Insights Report"])
        writer.writerow(["Metric", "Value"])
        for key, value in data["insights"].items():
            writer.writerow([INSIGHT_LABELS.get(key, key.replace("_", " ").title()), value])

    writer.writerow([])
    writer.writerow(["Interpretation limitation"])
    writer.writerow(["Group membership is analytical and does not guarantee future outcomes or purchasing decisions."])

    encoded = buffer.getvalue().encode("utf-8-sig")
    return StreamingResponse(
        iter([encoded]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}.csv"'},
    )


def xlsx_response(data, filename):
    workbook = Workbook()
    workbook.remove(workbook.active)

    header_fill = PatternFill("solid", fgColor="14213D")

    def style_sheet(sheet):
        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions
        for cell in sheet[1]:
            cell.fill = header_fill
            cell.font = Font(color="FFFFFF", bold=True)
            cell.alignment = Alignment(wrap_text=True)
        for column_cells in sheet.columns:
            width = min(max(len(str(cell.value or "")) + 2 for cell in column_cells), 36)
            sheet.column_dimensions[get_column_letter(column_cells[0].column)].width = width

    overview = workbook.create_sheet("Executive Summary")
    overview_rows = [
        ["Inventory Analysis Report", ""],
        ["Generation date", date.today().isoformat()],
        ["Total products analysed", data["total_products"]],
        ["Behaviour groups identified", data["n_clusters"]],
        ["Overall average monthly demand", data["overall"]["average_monthly_demand"]],
        ["Overall monthly sales frequency", data["overall"]["sales_frequency_month"]],
        ["Overall demand variability", data["overall"]["demand_variability_cv"]],
        ["Overall supplier delivery time (days)", data["overall"]["supplier_lead_time_days"]],
        ["Overall average stock shortage events", data["overall"]["stockout_events_12m"]],
    ]
    for row in overview_rows:
        overview.append(row)
    style_sheet(overview)

    groups = workbook.create_sheet("Behaviour Groups")
    groups.append(["Behaviour Group", "Product Count", "Percentage",
                   "Average Monthly Demand", "Monthly Sales Frequency",
                   "Demand Variability",                    "Supplier Delivery Time (days)",
                   "Stock Shortage Events (12 months)", "Storage Volume (litres)",
                   "Overall Average Difference"])
    for row in data["group_rows"]:
        demand_diff = 0
        if data["overall"]["average_monthly_demand"]:
            demand_diff = round(
                (row["average_monthly_demand"] - data["overall"]["average_monthly_demand"]) /
                data["overall"]["average_monthly_demand"] * 100,
                2,
            )
        groups.append([
            row["group"], row["products"], row["percentage"],
            row["average_monthly_demand"], row["sales_frequency_month"],
            row["demand_variability_cv"], row["supplier_lead_time_days"],
            row["stockout_events_12m"], row["storage_volume_litres"],
            f"{demand_diff}% average demand difference",
        ])
    style_sheet(groups)

    products = workbook.create_sheet("Products")
    product_columns = ["sku_id", "average_monthly_demand", "sales_frequency_month",
                       "demand_variability_cv", "supplier_lead_time_days",
                       "stockout_events_12m", "storage_volume_litres", "behaviour_group"]
    products.append([METRIC_LABELS.get(column, "Behaviour Group") for column in product_columns])
    for _, row in data["products"].iterrows():
        products.append([clean_value(row[column]) for column in product_columns])
    style_sheet(products)

    insights = workbook.create_sheet("Insights")
    insights.append(["Metric", "Value"])
    for key, value in data["insights"].items():
        insights.append([INSIGHT_LABELS.get(key, key.replace("_", " ").title()), value])
    style_sheet(insights)

    buffer = BytesIO()
    workbook.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}.xlsx"'},
    )


def pdf_response(data, filename):
    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    report_titles = {
        "overview": "Inventory Overview Report",
        "groups": "Behaviour Group Report",
        "products": "Product Details Report",
        "insights": "Inventory Insights Report",
    }
    story = [
        Paragraph(report_titles.get(data["report_type"], "Inventory Analysis Report"), styles["Title"]),
        Paragraph(f"Stockshelf · Generated {date.today().isoformat()}", styles["Normal"]),
        Spacer(1, 12),
    ]

    if data["report_type"] == "overview":
        story.append(Paragraph("Executive Summary", styles["Heading2"]))
        summary = [
            ["Metric", "Value"],
            ["Products analysed", str(data["total_products"])],
            ["Behaviour groups", str(data["n_clusters"])],
            ["Average monthly demand", str(round(data["overall"]["average_monthly_demand"], 2))],
            ["Average stock shortage events", str(round(data["overall"]["stockout_events_12m"], 2))],
            ["Average supplier delivery time", f"{round(data['overall']['supplier_lead_time_days'], 2)} days"],
            ["Products with recorded stock shortages", str(data["insights"]["products_with_stockouts"])],
        ]
        table = Table(summary, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14213D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D5DBE4")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ]))
        story.extend([table, Spacer(1, 12)])

    if data["report_type"] in {"overview", "groups"}:
        story.append(Paragraph("Behaviour Groups", styles["Heading2"]))
        group_table = [["Group", "Products", "Share", "Avg Demand", "Avg Stock Shortages", "Avg Delivery Time"]]
        for row in data["group_rows"]:
            group_table.append([
                str(row["group"]),
                str(row["products"]),
                f"{row['percentage']}%",
                str(row["average_monthly_demand"]),
                str(row["stockout_events_12m"]),
                f"{row['supplier_lead_time_days']} days",
            ])
        table = Table(group_table, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F5EFF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D5DBE4")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ]))
        story.extend([table, Spacer(1, 12)])

    if data["report_type"] == "products":
        story.append(Paragraph("Selected Products", styles["Heading2"]))
        product_table = [["Product ID (SKU)", "Demand", "Sales / month", "Demand Changes", "Delivery (days)", "Stock Shortages", "Behaviour Group"]]
        for _, row in data["products"].head(100).iterrows():
            product_table.append([
                str(row["sku_id"]),
                str(round(row["average_monthly_demand"], 2)),
                str(round(row["sales_frequency_month"], 2)),
                str(round(row["demand_variability_cv"], 2)),
                str(round(row["supplier_lead_time_days"], 2)),
                str(round(row["stockout_events_12m"], 2)),
                str(row["behaviour_group"]),
            ])
        table = Table(product_table, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14213D")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D5DBE4")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 7),
        ]))
        story.extend([table, Spacer(1, 8), Paragraph(
            f"{data['selected_products']} products matched the report selection.",
            styles["Normal"],
        )])
        if data["selected_products"] > 100:
            story.append(Paragraph("Only the first 100 products are shown in this PDF preview. Use CSV or XLSX for the complete selection.", styles["Normal"]))

    if data["report_type"] == "insights":
        story.extend([
            Paragraph("Inventory Insights", styles["Heading2"]),
            Paragraph(
                f"{data['insights']['high_variability_products']} products meet the upper-quarter demand-change threshold "
                f"of {data['insights']['high_variability_threshold']}. "
                f"{data['insights']['long_lead_products']} products meet the long-lead-time threshold "
                f"of {data['insights']['long_lead_threshold']} days.",
                styles["Normal"],
            ),
            Spacer(1, 8),
            Paragraph(
                f"{data['insights']['frequent_stockout_products']} products meet the frequent stock-shortage threshold "
                f"of {data['insights']['frequent_stockout_threshold']} events.",
                styles["Normal"],
            ),
        ])

    story.extend([
        Spacer(1, 12),
        Paragraph("Interpretation Limitations", styles["Heading2"]),
        Paragraph(
            "Reported groups and observations describe the available inventory data. They do not establish causes, "
            "guarantee future outcomes, or provide purchasing recommendations.",
            styles["Normal"],
        ),
    ])
    document.build(story)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}.pdf"'},
    )


@router.get("/cluster-profiles")
def get_cluster_profiles():

    try:
        df = load_dataset()

        X_scaled, scaler = preprocess_features(df)

        result = run_kmeans(X_scaled)

        profiles = generate_cluster_profiles(
            df,
            result["labels"]
        )

        return {
            "status": "success",
            "total_products": len(df),
            "n_clusters": result["n_clusters"],
            "cluster_profiles": profiles.to_dict(
                orient="index"
            )
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@router.get("/export")
def export_report(
    report_type: str = Query(default="overview"),
    format: str = Query(default="csv"),
    group: int | None = Query(default=None),
    sku_search: str | None = Query(default=None),
):
    if report_type not in {"overview", "groups", "products", "insights"}:
        raise HTTPException(status_code=400, detail="Unsupported report type.")
    if format not in {"csv", "xlsx", "pdf"}:
        raise HTTPException(status_code=400, detail="Unsupported export format.")

    try:
        data = build_report_data(report_type, group_filter=group, sku_search=sku_search)
        if data["total_products"] == 0:
            raise HTTPException(status_code=404, detail="No inventory data is available.")
        if report_type == "products" and data["selected_products"] == 0:
            raise HTTPException(status_code=404, detail="No products match the selected report filters.")

        filename = f"inventory_{report_type}_{date.today().isoformat()}"
        if format == "csv":
            return csv_response(data, filename)
        if format == "xlsx":
            return xlsx_response(data, filename)
        return pdf_response(data, filename)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate report: {str(error)}",
        )
