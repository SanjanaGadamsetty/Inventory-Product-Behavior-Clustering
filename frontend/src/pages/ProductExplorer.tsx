import { useState } from "react";
import { api, color, FEATURES, getProducts, name, Product, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type Similar = { similar_products: { product: Product; similarity_score: number }[] };

function Detail({ p, cluster }: { p: Product; cluster: number }) {
  const { data, error } = useLoad(() => api<Similar>(`/products/${p.sku_id}/similar`), [p.sku_id]);
  return (
    <aside>
      <h2>{p.sku_id}</h2>
      <p><i style={{ background: color(cluster) }} />{name(cluster)} (K-Means, 3 groups)</p>
      <dl>{FEATURES.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{p[k]}</dd></div>)}</dl>
      <h3>Most similar products</h3>
      {data ? data.similar_products.map((s) => (
        <p className="row" key={s.product.sku_id}><span>{s.product.sku_id}</span><b>{(s.similarity_score * 100).toFixed(1)}%</b></p>
      )) : <Status error={error} />}
    </aside>
  );
}

export default function ProductExplorer() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState<number>();
  const { data, error } = useLoad(() => Promise.all([getProducts(), api<Run>("/clustering/run?n_clusters=3", "POST")]));
  if (!data) return <Status error={error} />;
  const [products, run] = data;
  const found = products.map((p, i) => ({ p, i })).filter(({ p }) => p.sku_id.toLowerCase().includes(q.trim().toLowerCase()));
  const last = Math.max(0, Math.ceil(found.length / 15) - 1);
  return (
    <Page title="Products" note="Search a SKU, then select it to see its cluster and closest matches.">
      <input aria-label="Search SKU" placeholder="Search SKU, e.g. SKU00012" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      <div className="split">
        <div>
          <div className="scroll"><table>
            <thead><tr><th>SKU</th>{FEATURES.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
            <tbody>{found.slice(page * 15, page * 15 + 15).map(({ p, i }) => (
              <tr key={p.sku_id} className={sel === i ? "on" : ""}>
                <td><button className="link" onClick={() => setSel(i)}>{p.sku_id}</button></td>
                {FEATURES.map(([k]) => <td key={k}>{p[k]}</td>)}
              </tr>
            ))}</tbody>
          </table></div>
          {!found.length && <p>No SKU matches “{q}”.</p>}
          <div className="bar">
            <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page + 1} of {last + 1}</span>
            <button disabled={page >= last} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
        {sel !== undefined && <Detail p={products[sel]} cluster={run.cluster_labels[sel]} />}
      </div>
    </Page>
  );
}
