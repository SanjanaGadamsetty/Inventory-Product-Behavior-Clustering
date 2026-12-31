export type Product = { sku_id: string; [k: string]: string | number };
export type Run = {
  n_clusters: number;
  noise_points?: number;
  cluster_labels: number[];
  algorithm?: string;
  total_products?: number;
};

export const FEATURES: [string, string][] = [
  ["sales_frequency_month", "Monthly Sales Frequency"],
  ["average_monthly_demand", "Average Monthly Demand"],
  ["demand_variability_cv", "Demand Variability"],
  ["supplier_lead_time_days", "Supplier Delivery Time (days)"],
  ["stockout_events_12m", "Stock Shortage Events (12 months)"],
  ["storage_volume_litres", "Storage Volume (litres)"],
];

export const METRIC_FORMATS: Record<string, { decimals: number; unit?: string }> = {
  sales_frequency_month: { decimals: 1, unit: "times/month" },
  average_monthly_demand: { decimals: 2 },
  demand_variability_cv: { decimals: 2 },
  supplier_lead_time_days: { decimals: 1, unit: "days" },
  stockout_events_12m: { decimals: 1, unit: "events" },
  storage_volume_litres: { decimals: 1, unit: "litres" },
};

export function formatMetric(key: string, value: number | string | null | undefined) {
  const numeric = Number(value);
  if (value === null || value === undefined || !Number.isFinite(numeric)) return "Not available";
  const config = METRIC_FORMATS[key];
  const formatted = numeric.toLocaleString(undefined, {
    maximumFractionDigits: config?.decimals ?? 2,
    minimumFractionDigits: config?.decimals ?? 0,
  });
  return config?.unit ? `${formatted} ${config.unit}` : formatted;
}
export const COLORS = ["#1f5eff", "#e8590c", "#0a8f6a", "#9c36b5", "#b08900", "#c2255c", "#0b7285", "#5c6770"];
export const color = (c: number) => (c < 0 ? "#adb5bd" : COLORS[c % COLORS.length]);
export const name = (c: number) => (c < 0 ? "Noise" : `Behaviour Group ${c + 1}`);

export async function api<T>(path: string, method = "GET"): Promise<T> {
  const res = await fetch("/api" + path, { method }).catch(() => null);
  const body = await res?.json().catch(() => null);
  if (!res?.ok || !body) {
    if (!res) throw new Error("We could not reach the inventory service. Please try again.");
    if (res.status === 404) throw new Error("We could not find the requested information.");
    if (res.status >= 500) throw new Error("We could not complete this action right now. Please try again.");
    throw new Error(typeof body?.detail === "string" ? body.detail : "Please check the values and try again.");
  }
  return body as T;
}
export const getProducts = () => api<{ products: Product[] }>("/products/").then((r) => r.products);

export function profiles(products: Product[], labels: number[]) {
  return [...new Set(labels)].sort((a, b) => a - b).map((id) => {
    const rows = products.filter((_, i) => labels[i] === id);
    return { id, size: rows.length, avg: FEATURES.map(([k]) => rows.reduce((s, r) => s + Number(r[k]), 0) / rows.length) };
  });
}

export function download(file: string, rows: (string | number)[][]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
  a.download = file;
  a.click();
  URL.revokeObjectURL(a.href);
}
