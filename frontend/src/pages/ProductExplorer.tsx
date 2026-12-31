import { useEffect, useMemo, useState } from "react";
import { api, color, getProducts, Product, profiles, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type Similar = { similar_products: { product: Product; similarity_score: number }[] };
type SortKey =
  | "sku_id"
  | "average_monthly_demand"
  | "sales_frequency_month"
  | "demand_variability_cv"
  | "stockout_events_12m"
  | "supplier_lead_time_days";

const PAGE_SIZE = 15;

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const formatNumber = (value: number, digits = 1) =>
  value.toLocaleString(undefined, { maximumFractionDigits: digits });

function MetricTooltip({ label, text }: { label: string; text: string }) {
  return <span className="metric-tooltip" tabIndex={0} aria-label={`${label}: ${text}`}><span>{label}</span><b aria-hidden="true">i</b><span className="tooltip-content" role="tooltip">{text}</span></span>;
}

function getGroupLabel(
  groupId: number,
  groupProfiles: ReturnType<typeof profiles>,
  variabilityMedian: number,
  stockoutThreshold: number,
  leadMedian: number,
) {
  const profile = groupProfiles.find((group) => group.id === groupId);
  if (!profile) return "Review pattern";
  const stockouts = profile.avg[4];
  const variability = profile.avg[2];
  const lead = profile.avg[3];
  if (stockouts >= stockoutThreshold && variability > variabilityMedian) return "Variable demand and frequent stock shortage watch";
  if (variability > variabilityMedian) return "Variable demand pattern";
  if (stockouts >= stockoutThreshold) return "Frequent stock shortage pattern";
  if (lead > leadMedian) return "Longer replenishment pattern";
  return "Steadier inventory pattern";
}

function getGroupExplanation(
  groupId: number,
  groupProfiles: ReturnType<typeof profiles>,
  variabilityMedian: number,
  stockoutThreshold: number,
  leadMedian: number,
) {
  const profile = groupProfiles.find((group) => group.id === groupId);
  if (!profile) return "This product belongs to a reviewed behaviour pattern based on the current inventory analysis.";
  const stockouts = profile.avg[4];
  const variability = profile.avg[2];
  const lead = profile.avg[3];
  const signals: string[] = [];
  if (stockouts >= stockoutThreshold) signals.push("this pattern generally records more stock shortages");
  if (variability > variabilityMedian) signals.push("demand in this pattern varies above the typical middle value");
  if (lead > leadMedian) signals.push("supplier delivery times are longer than the typical middle value");
  if (!signals.length) return "This product follows the steadier pattern: average values are near or below the inventory review thresholds.";
  return `Compared with all inventory information, ${signals.join("; ")}.`;
}

function Detail({
  product,
  cluster,
  groupLabel,
  groupExplanation,
  variabilityMedian,
  stockoutThreshold,
  leadMedian,
  onSelect,
}: {
  product: Product;
  cluster: number;
  groupLabel: string;
  groupExplanation: string;
  variabilityMedian: number;
  stockoutThreshold: number;
  leadMedian: number;
  onSelect: (product: Product) => void;
}) {
  const { data, error } = useLoad(() => api<Similar>(`/products/${encodeURIComponent(String(product.sku_id))}/similar?top_n=5`), [product.sku_id]);
  const stockouts = Number(product.stockout_events_12m);
  const variability = Number(product.demand_variability_cv);
  const lead = Number(product.supplier_lead_time_days);
  const attention: string[] = [];
  if (stockouts >= stockoutThreshold) attention.push(`${stockouts} stock shortage events recorded`);
  if (variability > variabilityMedian) attention.push("demand changes are above the typical middle value");
  if (lead > leadMedian) attention.push("supplier delivery time is longer than the typical middle value");

  return (
    <aside className="product-detail" aria-label={`Details for ${product.sku_id}`}>
      <div className="detail-heading">
        <div>
          <p className="eyebrow">Product details</p>
          <h2>{product.sku_id}</h2>
        </div>
      </div>

      <div className="behaviour-badge" style={{ borderLeftColor: color(cluster) }}>
        <span className="legend-swatch" style={{ background: color(cluster) }} />
        <div><small>Behaviour group</small><strong>{groupLabel}</strong></div>
      </div>
      <p className="group-explanation">{groupExplanation}</p>
      <a className="text-link" href={`#clusters?group=${cluster}`}>Compare behaviour groups →</a>

      {attention.length > 0 && (
        <div className="detail-attention">
          <h3>Why it may need attention</h3>
          <ul>{attention.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <p>These are investigation signals, not purchasing recommendations.</p>
        </div>
      )}

      <div className="detail-section">
        <h3>Demand behaviour</h3>
        <dl>
          <div>
            <dt><MetricTooltip label="Average Monthly Demand" text="The typical amount demanded each month."/></dt>
            <dd>{formatNumber(Number(product.average_monthly_demand), 1)}</dd>
          </div>
          <div>
            <dt><MetricTooltip label="Monthly Sales Frequency" text="How frequently sales occur in a month."/></dt>
            <dd>{formatNumber(Number(product.sales_frequency_month), 1)} times</dd>
          </div>
        </dl>
      </div>

      <div className="detail-section">
        <h3>Demand and supply</h3>
        <dl>
          <div>
            <dt><MetricTooltip label="Demand Variability" text="Higher values mean demand changes more noticeably over time."/></dt>
            <dd>{formatNumber(variability, 2)}</dd>
          </div>
          <div>
            <dt><MetricTooltip label="Supplier Delivery Time" text="Approximately how many days a supplier takes to deliver replenishment."/></dt>
            <dd>{formatNumber(lead, 0)} days</dd>
          </div>
        </dl>
      </div>

      <div className="detail-section">
        <h3>Stock history</h3>
        <dl>
          <div>
            <dt><MetricTooltip label="Stock Shortage Events" text="How many times a product was recorded without available stock during the 12-month period."/></dt>
            <dd>{formatNumber(stockouts, 0)} events</dd>
          </div>
        </dl>
      </div>

      <div className="detail-section similar-section">
        <h3>Similar products</h3>
        {!data ? <Status error={error}/> : data.similar_products.length ? (
          <div className="similar-list">
            {data.similar_products.map((item) => (
              <button
                type="button"
                className="similar-item"
                key={item.product.sku_id}
                onClick={() => onSelect(item.product)}
                title="Open this product's details"
              >
                <span><strong>{item.product.sku_id}</strong><small>Similar inventory profile</small></span>
                <b>{formatNumber(item.similarity_score * 100, 1)}%</b>
              </button>
            ))}
          </div>
        ) : (
          <p className="detail-empty">No other products were returned as similar.</p>
        )}
      </div>
    </aside>
  );
}

export default function ProductExplorer() {
  const [q, setQ] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [stockoutFilter, setStockoutFilter] = useState("all");
  const [variabilityFilter, setVariabilityFilter] = useState("all");
  const [leadFilter, setLeadFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("sku_id");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [selectedSku, setSelectedSku] = useState<string>();
  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>("/clustering/run?n_clusters=3", "POST"),
  ]));

  useEffect(() => {
    if (!data) return;
    const query = location.hash.split("?")[1];
    const sku = query ? new URLSearchParams(query).get("sku") : null;
    if (sku) setSelectedSku(sku);
  }, [data, location.hash]);

  useEffect(() => {
    setPage(0);
  }, [q, groupFilter, stockoutFilter, variabilityFilter, leadFilter]);

  const prepared = useMemo(() => {
    if (!data) return null;
    const [products, run] = data;
    if (!products.length) return { products, run, profiles: [], variabilityMedian: 0, stockoutThreshold: 2, leadMedian: 0, labels: {} as Record<number, string> };

    const groupProfiles = profiles(products, run.cluster_labels);
    const variabilityMedian = median(products.map((product) => Number(product.demand_variability_cv)));
    const stockoutThreshold = 2;
    const leadMedian = median(products.map((product) => Number(product.supplier_lead_time_days)));
    const labels = Object.fromEntries(groupProfiles.map((group) =>
      [group.id, getGroupLabel(group.id, groupProfiles, variabilityMedian, stockoutThreshold, leadMedian)],
    )) as Record<number, string>;
    return { products, run, profiles: groupProfiles, variabilityMedian, stockoutThreshold, leadMedian, labels };
  }, [data]);

  if (!prepared) {
    return (
      <Page title="Product Explorer" note="Search and understand how individual products behave across demand, stock shortages, and supplier delivery times.">
        <Status error={error}/>
      </Page>
    );
  }

  const { products, run, profiles: groupProfiles, variabilityMedian, stockoutThreshold, leadMedian, labels } = prepared;
  if (!products.length) {
    return (
      <Page title="Product Explorer" note="Search and understand how individual products behave across demand, stock shortages, and supplier delivery times.">
        <div className="product-empty"><h2>No products are available</h2><p>Add or restore the inventory information before exploring products.</p><a className="primary-link" href="#dataset">View inventory data</a></div>
      </Page>
    );
  }

  const found = products.map((product, index) => ({ product, index })).filter(({ product, index }) => {
    const matchesSearch = String(product.sku_id).toLowerCase().includes(q.trim().toLowerCase());
    const cluster = run.cluster_labels[index];
    const matchesGroup = groupFilter === "all" || String(cluster) === groupFilter;
    const stockouts = Number(product.stockout_events_12m);
    const matchesStockouts =
      stockoutFilter === "all"
      || (stockoutFilter === "few" && stockouts < 2)
      || (stockoutFilter === "frequent" && stockouts >= stockoutThreshold);
    const variability = Number(product.demand_variability_cv);
    const matchesVariability =
      variabilityFilter === "all"
      || (variabilityFilter === "low" && variability <= variabilityMedian)
      || (variabilityFilter === "high" && variability > variabilityMedian);
    const lead = Number(product.supplier_lead_time_days);
    const matchesLead =
      leadFilter === "all"
      || (leadFilter === "short" && lead <= leadMedian)
      || (leadFilter === "long" && lead > leadMedian);
    return matchesSearch && matchesGroup && matchesStockouts && matchesVariability && matchesLead;
  });

  const sorted = [...found].sort((a, b) => {
    let left: string | number = a.product[sortKey];
    let right: string | number = b.product[sortKey];
    if (sortKey !== "sku_id") {
      left = Number(left);
      right = Number(right);
    } else {
      left = String(left).toLowerCase();
      right = String(right).toLowerCase();
    }
    if (left < right) return sortDirection === "asc" ? -1 : 1;
    if (left > right) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  const last = Math.max(0, Math.ceil(sorted.length / PAGE_SIZE) - 1);
  const safePage = Math.min(page, last);
  const visible = sorted.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const selected = selectedSku ? products.find((product) => String(product.sku_id) === selectedSku) : undefined;
  const selectedIndex = selected ? products.indexOf(selected) : -1;
  const selectedCluster = selectedIndex >= 0 ? run.cluster_labels[selectedIndex] : -1;

  const clearFilters = () => {
    setQ("");
    setGroupFilter("all");
    setStockoutFilter("all");
    setVariabilityFilter("all");
    setLeadFilter("all");
  };

  const hasFilters = Boolean(q) || groupFilter !== "all" || stockoutFilter !== "all" || variabilityFilter !== "all" || leadFilter !== "all";

  const changeSort = (key: SortKey) => {
    if (sortKey === key) setSortDirection((direction) => direction === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDirection(key === "sku_id" ? "asc" : "desc");
    }
  };

  const sortHeader = (key: SortKey, label: string, tooltip: string) => (
    <th
      scope="col"
      aria-sort={sortKey === key ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}
    >
      <button className="sort-button" type="button" onClick={() => changeSort(key)} title={tooltip}>
        {label}<span aria-hidden="true">{sortKey === key ? (sortDirection === "asc" ? " ↑" : " ↓") : " ↕"}</span>
      </button>
    </th>
  );

  const selectProduct = (product: Product) => {
    setSelectedSku(String(product.sku_id));
    location.hash = `#products?sku=${encodeURIComponent(String(product.sku_id))}`;
  };

  return (
    <div className="product-explorer">
      <Page
        title="Product Explorer"
        note="Search and understand how individual products behave across demand, stock shortages, and supplier delivery times."
      >
        <div className="product-count" aria-live="polite"><strong>{products.length.toLocaleString()}</strong> products available</div>

        <section className="product-controls" aria-label="Search and filter products">
          <div className="search-row">
            <label className="product-search">
              <span>Search by Product ID</span>
              <input
                type="search"
                aria-label="Search by Product ID"
                placeholder="Search Product ID, for example SKU00012"
                value={q}
                onChange={(event) => setQ(event.target.value)}
              />
            </label>
          </div>
          <div className="filter-row">
            <label>
              <span>Behaviour group</span>
              <select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                <option value="all">All behaviour groups</option>
                {groupProfiles.map((group) => (
                  <option key={group.id} value={String(group.id)}>{labels[group.id]}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Stock shortage frequency</span>
              <select value={stockoutFilter} onChange={(event) => setStockoutFilter(event.target.value)}>
                <option value="all">Any frequency</option>
                <option value="few">Fewer than 2 events</option>
                <option value="frequent">2 or more events</option>
              </select>
            </label>
            <label>
              <span>Demand variability</span>
              <select value={variabilityFilter} onChange={(event) => setVariabilityFilter(event.target.value)}>
                <option value="all">Any variability</option>
                <option value="low">At or below the typical middle value</option>
                <option value="high">Above the typical middle value</option>
              </select>
            </label>
            <label>
              <span>Supplier delivery time</span>
              <select value={leadFilter} onChange={(event) => setLeadFilter(event.target.value)}>
                <option value="all">Any delivery time</option>
                <option value="short">At or below the typical middle value</option>
                <option value="long">Above the typical middle value</option>
              </select>
            </label>
            <button className="clear-button" type="button" onClick={clearFilters} disabled={!hasFilters}>Clear all filters</button>
          </div>
          <p className="match-count" aria-live="polite"><strong>{sorted.length.toLocaleString()}</strong> matching {sorted.length === 1 ? "product" : "products"}</p>
        </section>

        {sorted.length === 0 ? (
          <div className="product-empty">
            <h2>No products match these filters</h2>
            <p>Try a different Product ID or remove one or more filters.</p>
            <button className="primary" type="button" onClick={clearFilters}>Clear all filters</button>
          </div>
        ) : (
          <div className="product-layout">
            <div className="product-table-wrap">
              <div className="scroll product-table-scroll">
                <table className="product-table">
                  <thead>
                    <tr>
                      {sortHeader("sku_id", "Product ID (SKU)", "Sort by product ID")}
                      {sortHeader("average_monthly_demand", "Average Monthly Demand", "Sort by average monthly demand")}
                      {sortHeader("sales_frequency_month", "Monthly Sales Frequency", "Sort by monthly sales frequency")}
                      {sortHeader("demand_variability_cv", "Demand Variability", "Higher values indicate demand changes more noticeably")}
                      {sortHeader("stockout_events_12m", "Stock Shortage Events", "Recorded stock shortages in the last 12 months")}
                      {sortHeader("supplier_lead_time_days", "Supplier Delivery Time", "Supplier replenishment time in days")}
                      <th scope="col">Behaviour Group</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(({ product, index }) => {
                      const cluster = run.cluster_labels[index];
                      const stockouts = Number(product.stockout_events_12m);
                      const variability = Number(product.demand_variability_cv);
                      const lead = Number(product.supplier_lead_time_days);
                      const needsAttention = stockouts >= stockoutThreshold || variability > variabilityMedian || lead > leadMedian;
                      return (
                        <tr key={String(product.sku_id)} className={selectedSku === String(product.sku_id) ? "on" : ""}>
                          <td><strong className="sku-cell">{product.sku_id}</strong>{needsAttention && <span className="attention-dot" title="This product meets at least one review signal" aria-label="Review signal">Review</span>}</td>
                          <td>{formatNumber(Number(product.average_monthly_demand), 1)}</td>
                          <td>{formatNumber(Number(product.sales_frequency_month), 1)}</td>
                          <td className={variability > variabilityMedian ? "high-value" : ""}>{formatNumber(variability, 2)}</td>
                          <td className={stockouts >= stockoutThreshold ? "high-value" : ""}>{formatNumber(stockouts, 0)}</td>
                          <td className={lead > leadMedian ? "high-value" : ""}>{formatNumber(lead, 0)} days</td>
                          <td><span className="table-group"><i style={{ background: color(cluster) }}/>{labels[cluster]}</span></td>
                          <td><button className="table-action" type="button" onClick={() => selectProduct(product)} aria-label={`View details for ${product.sku_id}`}>View details</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="pagination" aria-label="Product table pagination">
                <button type="button" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
                <span>Page {safePage + 1} of {last + 1}</span>
                <button type="button" disabled={safePage >= last} onClick={() => setPage(safePage + 1)}>Next</button>
              </div>
            </div>

            {selected && (
              <Detail
                product={selected}
                cluster={selectedCluster}
                groupLabel={labels[selectedCluster] || "Review pattern"}
                groupExplanation={getGroupExplanation(selectedCluster, groupProfiles, variabilityMedian, stockoutThreshold, leadMedian)}
                variabilityMedian={variabilityMedian}
                stockoutThreshold={stockoutThreshold}
                leadMedian={leadMedian}
                onSelect={selectProduct}
              />
            )}
          </div>
        )}
      </Page>
    </div>
  );
}
