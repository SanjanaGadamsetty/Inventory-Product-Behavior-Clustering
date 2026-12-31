import { useMemo, useState } from "react";
import { api, getProducts, profiles, Product, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type ReportType = "overview" | "groups" | "products" | "insights";
type ExportFormat = "csv" | "xlsx" | "pdf";

const reports: {
  id: ReportType;
  title: string;
  description: string;
  includes: string[];
}[] = [
  {
    id: "overview",
    title: "Inventory Overview",
    description: "A concise summary of the current inventory analysis.",
    includes: ["Product and group totals", "Demand and stock shortage summaries", "Supplier delivery-time summary"],
  },
  {
    id: "groups",
    title: "Behaviour Group Report",
    description: "Compare identified product patterns and their average characteristics.",
    includes: ["Group counts and percentages", "Average metrics", "Comparison with overall averages", "Product IDs (SKUs)"],
  },
  {
    id: "products",
    title: "Product Details",
    description: "Export available inventory metrics and the assigned behaviour group.",
    includes: ["All products or filtered Product IDs", "Available inventory metrics", "Behaviour group assignment"],
  },
  {
    id: "insights",
    title: "Inventory Insights",
    description: "Share the most meaningful calculated patterns and supporting values.",
    includes: ["Demand and stock shortage findings", "Supplier delivery-time findings", "Behaviour-group observations"],
  },
];

const formatNumber = (value: number, digits = 1) =>
  Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : "Not available";

function median(values: number[]) {
  const valid = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!valid.length) return 0;
  const middle = Math.floor(valid.length / 2);
  return valid.length % 2 ? valid[middle] : (valid[middle - 1] + valid[middle]) / 2;
}

function percentile(values: number[], fraction: number) {
  const valid = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!valid.length) return 0;
  const index = (valid.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return valid[lower];
  return valid[lower] + (valid[upper] - valid[lower]) * (index - lower);
}

function average(products: Product[], key: string) {
  const values = products.map((product) => Number(product[key])).filter(Number.isFinite);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function friendlyGroupName(groupId: number, groupProfiles: ReturnType<typeof profiles>, overall: number[]) {
  const profile = groupProfiles.find((group) => group.id === groupId);
  if (!profile) return `Behaviour group ${groupId + 1}`;
  const signals: string[] = [];
  if (profile.avg[1] > overall[1]) signals.push("High Demand");
  if (profile.avg[2] > overall[2]) signals.push("Variable Demand");
  if (profile.avg[3] > overall[3]) signals.push("Longer Delivery Time");
  if (profile.avg[4] > overall[4]) signals.push("Frequent Stock Shortages");
  return signals.length ? signals.slice(0, 2).join(" / ") : "Steadier Inventory Pattern";
}

export default function Reports() {
  const [reportType, setReportType] = useState<ReportType>("overview");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");
  const [groupFilter, setGroupFilter] = useState("all");
  const [skuSearch, setSkuSearch] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string }>();
  const [generating, setGenerating] = useState(false);

  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>("/clustering/run?n_clusters=3", "POST"),
  ]));

  const prepared = useMemo(() => {
    if (!data) return null;
    const [products, run] = data;
    if (!products.length) return null;
    const rows = profiles(products, run.cluster_labels);
    const overall = [
      average(products, "storage_volume_litres"),
      average(products, "average_monthly_demand"),
      average(products, "demand_variability_cv"),
      average(products, "supplier_lead_time_days"),
      average(products, "stockout_events_12m"),
      average(products, "storage_volume_litres"),
    ];
    const names = Object.fromEntries(rows.map((row) =>
      [row.id, friendlyGroupName(row.id, rows, overall)],
    )) as Record<number, string>;
    return { products, run, rows, overall, names };
  }, [data]);

  if (!prepared) {
    return (
      <Page title="Reports & Exports" note="Generate clear summaries of your inventory analysis and export the information you need.">
        {error ? <Status error={error}/> : data ? (
          <div className="reports-empty"><h2>No report data is available</h2><p>Add or restore the inventory information before generating reports.</p></div>
        ) : <Status/>}
      </Page>
    );
  }

  const { products, run, rows, overall, names } = prepared;
  const selectedReport = reports.find((report) => report.id === reportType) || reports[0];
  const filteredProducts = products.filter((product) => {
    const index = products.indexOf(product);
    const cluster = run.cluster_labels[index];
    const matchesGroup = groupFilter === "all" || String(cluster) === groupFilter;
    const matchesSku = !skuSearch.trim() || String(product.sku_id).toLowerCase().includes(skuSearch.trim().toLowerCase());
    return matchesGroup && matchesSku;
  });

  const highDemandThreshold = percentile(products.map((product) => Number(product.average_monthly_demand)), 0.75);
  const lowSalesThreshold = percentile(products.map((product) => Number(product.sales_frequency_month)), 0.25);
  const highVariabilityThreshold = percentile(products.map((product) => Number(product.demand_variability_cv)), 0.75);
  const longLeadThreshold = percentile(products.map((product) => Number(product.supplier_lead_time_days)), 0.75);
  const frequentStockoutThreshold = percentile(products.map((product) => Number(product.stockout_events_12m)), 0.75);
  const largestGroup = [...rows].sort((a, b) => b.size - a.size)[0];

  const previewLines = reportType === "overview"
    ? [
        `${products.length.toLocaleString()} products analysed across ${rows.length} behaviour groups.`,
        `Average monthly demand: ${formatNumber(overall[1], 2)}.`,
        `Average stock shortage events: ${formatNumber(overall[4], 2)}.`,
        `Average supplier delivery time: ${formatNumber(overall[3], 1)} days.`,
      ]
    : reportType === "groups"
      ? [
          `${rows.length} behaviour groups included.`,
          `Largest group: ${names[largestGroup.id]} (${largestGroup.size} products, ${(largestGroup.size / products.length * 100).toFixed(1)}%).`,
          "Each group includes count, percentage, average characteristics, and selected Product IDs.",
        ]
      : reportType === "products"
        ? [
            `${filteredProducts.length.toLocaleString()} of ${products.length.toLocaleString()} products selected.`,
            "Includes Product ID, demand, sales frequency, demand changes, delivery time, stock shortages, storage volume, and behaviour group.",
            groupFilter === "all" ? "All behaviour groups are included." : `Behaviour group filter: ${names[Number(groupFilter)]}.`,
          ]
        : [
            `${products.filter((product) => Number(product.stockout_events_12m) > 0).length} products have recorded stock shortages.`,
            `${products.filter((product) => Number(product.demand_variability_cv) >= highVariabilityThreshold).length} products meet the high-variability threshold (${formatNumber(highVariabilityThreshold, 2)}).`,
            `${products.filter((product) => Number(product.supplier_lead_time_days) >= longLeadThreshold).length} products meet the long delivery-time threshold (${formatNumber(longLeadThreshold, 0)} days).`,
            `Frequent stock-shortage threshold: ${formatNumber(frequentStockoutThreshold, 0)} events.`,
          ];

  const generateReport = async () => {
    if (reportType === "products" && filteredProducts.length === 0) {
      setFeedback({ kind: "error", text: "No products match this report selection. Clear or change the filters." });
      return;
    }
    setGenerating(true);
    setFeedback(undefined);
    const params = new URLSearchParams({
      report_type: reportType,
      format: exportFormat,
    });
    if (reportType === "products" || reportType === "groups") {
      if (groupFilter !== "all") params.set("group", groupFilter);
    }
    if (reportType === "products") {
      if (skuSearch.trim()) params.set("sku_search", skuSearch.trim());
    }

    try {
      const response = await fetch(`/api/reports/export?${params.toString()}`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail || "The report could not be generated.");
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition");
      const filenameMatch = disposition?.match(/filename="([^"]+)"/);
      const filename = filenameMatch?.[1] || `inventory_${reportType}_${new Date().toISOString().slice(0, 10)}.${exportFormat}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setFeedback({ kind: "success", text: `${selectedReport.title} downloaded successfully.` });
    } catch (caught) {
      setFeedback({
        kind: "error",
        text: caught instanceof Error ? caught.message : "The report could not be generated.",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="reports-page">
      <Page
        title="Reports & Exports"
        note="Generate clear summaries of your inventory analysis and export the information you need."
      >
        <div className="report-status-strip">
          <span><strong>{products.length.toLocaleString()}</strong> products available</span>
          <span><strong>{rows.length}</strong> behaviour groups available</span>
        </div>

        <section aria-labelledby="report-category-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">1. Choose a report</p>
              <h2 id="report-category-heading">Report categories</h2>
            </div>
          </div>
          <div className="report-card-grid">
            {reports.map((report) => (
              <button
                type="button"
                className={`report-card${reportType === report.id ? " active" : ""}`}
                key={report.id}
                onClick={() => {
                  setReportType(report.id);
                  setFeedback(undefined);
                }}
                aria-pressed={reportType === report.id}
              >
                <strong>{report.title}</strong>
                <span>{report.description}</span>
                <ul>{report.includes.map((item) => <li key={item}>{item}</li>)}</ul>
              </button>
            ))}
          </div>
        </section>

        <section className="report-config" aria-labelledby="customise-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">2. Customise and preview</p>
              <h2 id="customise-heading">{selectedReport.title}</h2>
            </div>
          </div>
          <div className="report-customisation">
            {reportType === "products" && (
              <>
                <label>
                  <span>Behaviour group</span>
                  <select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                    <option value="all">All behaviour groups</option>
                    {rows.map((row) => <option key={row.id} value={String(row.id)}>{names[row.id]}</option>)}
                  </select>
                </label>
                <label>
                  <span>Find Product ID</span>
                  <input
                    type="search"
                    value={skuSearch}
                    onChange={(event) => setSkuSearch(event.target.value)}
                    placeholder="Optional Product ID search"
                  />
                </label>
              </>
            )}
            {reportType === "groups" && (
              <label>
                <span>Behaviour group</span>
                <select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                  <option value="all">All behaviour groups</option>
                  {rows.map((row) => <option key={row.id} value={String(row.id)}>{names[row.id]}</option>)}
                </select>
              </label>
            )}
          </div>
          <aside className="report-preview" aria-label="Report preview">
            <p className="eyebrow">Report preview</p>
            <h3>{selectedReport.title}</h3>
            <ul>{previewLines.map((line) => <li key={line}>{line}</li>)}</ul>
          </aside>
        </section>

        <section className="report-export" aria-labelledby="format-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">3. Choose a format</p>
              <h2 id="format-heading">Download report</h2>
            </div>
          </div>
          <div className="export-format-grid">
            {([
              ["csv", "CSV", "Spreadsheet-compatible text"],
              ["xlsx", "Excel", "Workbook with organised sheets"],
              ["pdf", "PDF", "Professional printable report"],
            ] as [ExportFormat, string, string][]).map(([id, title, description]) => (
              <button
                type="button"
                className={`format-card${exportFormat === id ? " active" : ""}`}
                key={id}
                onClick={() => setExportFormat(id)}
                aria-pressed={exportFormat === id}
              >
                <strong>{title}</strong>
                <span>{description}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="primary report-download"
            onClick={generateReport}
            disabled={generating}
          >
            {generating ? "Generating report…" : `Generate and download ${exportFormat.toUpperCase()}`}
          </button>
          {feedback && (
            <p className={feedback.kind === "success" ? "export-success" : "export-error"} role={feedback.kind === "error" ? "alert" : "status"}>
              {feedback.text}
            </p>
          )}
          <p className="report-limitations">
            Reports describe the available inventory data. Behaviour-group membership is analytical and does not guarantee future outcomes or provide purchasing recommendations.
          </p>
        </section>
      </Page>
    </div>
  );
}
