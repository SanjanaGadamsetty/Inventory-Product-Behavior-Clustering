export type Product = { sku_id: string; [k: string]: string | number };
export type Run = { n_clusters: number; noise_points?: number; cluster_labels: number[] };

export const FEATURES: [string, string][] = [
  ["sales_frequency_month", "Sales / month"],
  ["average_monthly_demand", "Monthly demand"],
  ["demand_variability_cv", "Demand variability"],
  ["supplier_lead_time_days", "Lead time (days)"],
  ["stockout_events_12m", "Stockouts (12m)"],
  ["storage_volume_litres", "Volume (L)"],
];
export const COLORS = ["#1f5eff", "#e8590c", "#0a8f6a", "#9c36b5", "#b08900", "#c2255c", "#0b7285", "#5c6770"];
export const color = (c: number) => (c < 0 ? "#adb5bd" : COLORS[c % COLORS.length]);
export const name = (c: number) => (c < 0 ? "Noise" : `Cluster ${c + 1}`);

export async function api<T>(path: string, method = "GET"): Promise<T> {
  const res = await fetch("/api" + path, { method }).catch(() => null);
  const body = await res?.json().catch(() => null);
  if (!res?.ok || !body) throw new Error(body?.detail ?? "Backend not reachable. Start it on port 8000, then reload.");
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
