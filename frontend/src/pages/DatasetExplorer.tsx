import { api } from "../api";
import { Page, Status, useLoad } from "../ui";

type Summary = { data: { total_products: number; columns: string[]; missing_values: Record<string, number>; data_types: Record<string, string> } };

const labels: Record<string, string> = {
  sku_id: "Product ID (SKU)",
  average_monthly_demand: "Average Monthly Demand",
  sales_frequency_month: "Monthly Sales Frequency",
  demand_variability_cv: "Demand Variability",
  supplier_lead_time_days: "Supplier Delivery Time (days)",
  stockout_events_12m: "Stock Shortage Events (12 months)",
  storage_volume_litres: "Storage Volume (litres)",
};

export default function DatasetExplorer() {
  const { data, error } = useLoad(() => api<Summary>("/dataset/summary"));
  if (!data) return <Status error={error} />;
  const d = data.data;
  return (
    <Page title="Inventory Data" note={`${d.total_products.toLocaleString()} products and ${d.columns.length} available information fields.`}>
      <div className="scroll"><table>
        <thead><tr><th>Information</th><th>Value format</th><th>Missing entries</th></tr></thead>
        <tbody>{d.columns.map((c) => <tr key={c}><td>{labels[c] || c}</td><td>{d.data_types[c] === "int64" ? "Whole number" : d.data_types[c] === "float64" ? "Decimal number" : "Text"}</td><td>{d.missing_values[c]}</td></tr>)}</tbody>
      </table></div>
    </Page>
  );
}
