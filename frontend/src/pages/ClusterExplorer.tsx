import { useState } from "react";
import { api, color, download, FEATURES, getProducts, name, Product, profiles, Run } from "../api";
import { Page, ProfileTable, Shelf, Status, useLoad } from "../ui";

function Scatter({ products, labels }: { products: Product[]; labels: number[] }) {
  const [x, setX] = useState(1);
  const [y, setY] = useState(2);
  const max = (i: number) => Math.max(...products.map((p) => Number(p[FEATURES[i][0]]))) || 1;
  const mx = max(x), my = max(y);
  const pick = (label: string, v: number, set: (n: number) => void) => (
    <label>{label}<select value={v} onChange={(e) => set(+e.target.value)}>
      {FEATURES.map(([k, l], i) => <option key={k} value={i}>{l}</option>)}
    </select></label>
  );
  return (
    <>
      <div className="bar">{pick("Across", x, setX)}{pick("Up", y, setY)}</div>
      <svg viewBox="0 0 800 380" role="img" aria-label={`${FEATURES[x][1]} against ${FEATURES[y][1]}`}>
        <path d="M40 10V340H790" fill="none" stroke="#8a94a3" />
        {products.map((p, i) => (
          <circle key={p.sku_id} r="2.5" opacity=".6" fill={color(labels[i])}
            cx={40 + (Number(p[FEATURES[x][0]]) / mx) * 745} cy={340 - (Number(p[FEATURES[y][0]]) / my) * 325} />
        ))}
        <text x="790" y="365" textAnchor="end">{FEATURES[x][1]} (max {mx})</text>
        <text x="44" y="20">{FEATURES[y][1]} (max {my})</text>
      </svg>
    </>
  );
}

export default function ClusterExplorer() {
  const [algo, setAlgo] = useState("kmeans");
  const [k, setK] = useState(3);
  const [eps, setEps] = useState(1.5);
  const [min, setMin] = useState(5);
  const [query, setQuery] = useState("/clustering/run?n_clusters=3");
  const { data, error } = useLoad(() => Promise.all([getProducts(), api<Run>(query, "POST")]), [query]);
  const run = () => setQuery(
    algo === "kmeans" ? `/clustering/run?n_clusters=${k}`
      : algo === "agglomerative" ? `/clustering/run/agglomerative?n_clusters=${k}`
      : `/clustering/run/dbscan?eps=${eps}&min_samples=${min}`);
  const num = (label: string, v: number, set: (n: number) => void, lo: number, hi: number, step = 1) => (
    <label>{label}<input type="number" value={v} min={lo} max={hi} step={step} onChange={(e) => set(+e.target.value)} /></label>
  );
  const rows = data && profiles(data[0], data[1].cluster_labels);
  return (
    <Page title="Cluster explorer" note="Choose a method, change its settings and compare the groups.">
      <form className="bar" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label>Method<select value={algo} onChange={(e) => setAlgo(e.target.value)}>
          <option value="kmeans">K-Means</option><option value="agglomerative">Agglomerative</option><option value="dbscan">DBSCAN</option>
        </select></label>
        {algo === "dbscan" ? <>{num("Radius (eps)", eps, setEps, 0.1, 10, 0.1)}{num("Min samples", min, setMin, 1, 100)}</> : num("Clusters", k, setK, 2, 8)}
        <button className="primary">Run clustering</button>
      </form>
      {!data || !rows ? <Status error={error} /> : <>
        <Shelf groups={rows} />
        <Scatter products={data[0]} labels={data[1].cluster_labels} />
        <h2>Cluster profiles</h2>
        <ProfileTable rows={rows} />
        <button onClick={() => download("sku_clusters.csv", [["sku_id", "cluster"], ...data[0].map((p, i) => [p.sku_id, name(data[1].cluster_labels[i])])])}>Download SKU clusters (CSV)</button>
      </>}
    </Page>
  );
}
