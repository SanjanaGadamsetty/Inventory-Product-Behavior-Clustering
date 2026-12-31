import { useEffect, useMemo, useState } from "react";
import { api, color, download, FEATURES, getProducts, name, Product, profiles, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type SortKey = "sku_id" | "average_monthly_demand" | "sales_frequency_month" | "demand_variability_cv" | "supplier_lead_time_days" | "stockout_events_12m";

const formatNumber = (value: number, digits = 1) =>
  value.toLocaleString(undefined, { maximumFractionDigits: digits });

function average(products: Product[], key: string) {
  if (!products.length) return 0;
  return products.reduce((sum, product) => sum + Number(product[key] ?? 0), 0) / products.length;
}

function friendlyGroupName(
  groupId: number,
  groupProfiles: ReturnType<typeof profiles>,
  overall: number[],
) {
  const profile = groupProfiles.find((group) => group.id === groupId);
  if (!profile) return `Behaviour pattern ${groupId + 1}`;
  const demand = profile.avg[1];
  const variability = profile.avg[2];
  const lead = profile.avg[3];
  const stockouts = profile.avg[4];
  const patterns: string[] = [];

  if (demand > overall[1]) patterns.push("High-Demand");
  if (variability > overall[2]) patterns.push("Variable-Demand");
  if (lead > overall[3]) patterns.push("Longer-Delivery-Time");
  if (stockouts > overall[4]) patterns.push("Frequent-Stock-Shortages");

  if (!patterns.length) return "Steadier-Pattern Products";
  return patterns.slice(0, 2).join(" / ") + " Products";
}

function groupExplanation(
  groupId: number,
  groupProfiles: ReturnType<typeof profiles>,
  overall: number[],
) {
  const profile = groupProfiles.find((group) => group.id === groupId);
  if (!profile) return "Products in this pattern share similarities in the available inventory data.";
  const descriptions: string[] = [];
  if (profile.avg[1] > overall[1]) descriptions.push("higher average monthly demand");
  if (profile.avg[2] > overall[2]) descriptions.push("above-average demand variability");
  if (profile.avg[3] > overall[3]) descriptions.push("longer supplier delivery times");
  if (profile.avg[4] > overall[4]) descriptions.push("more frequent stock shortage events");
  if (profile.avg[5] < overall[5]) descriptions.push("below-average storage volume");
  if (!descriptions.length) return "This group is generally near the overall inventory averages and is more consistent with steadier inventory patterns.";
  return `Compared with all inventory data, this group shows ${descriptions.join(", ")}.`;
}

function Scatter({
  products,
  labels,
  selectedGroup,
}: {
  products: Product[];
  labels: number[];
  selectedGroup: number | "all";
}) {
  const [x, setX] = useState(1);
  const [y, setY] = useState(2);
  const [hovered, setHovered] = useState<{ sku: string; x: number; y: number } | null>(null);
  const max = (featureIndex: number) =>
    Math.max(...products.map((product) => Number(product[FEATURES[featureIndex][0]]))) || 1;
  const mx = max(x);
  const my = max(y);

  const pick = (label: string, value: number, setValue: (value: number) => void) => (
    <label>{label}
      <select value={value} onChange={(event) => setValue(+event.target.value)}>
        {FEATURES.map(([key, text], index) => (
          <option key={key} value={index}>{text}</option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="group-panel scatter-panel" aria-labelledby="relationship-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Visual comparison</p>
          <h2 id="relationship-heading">How products are distributed</h2>
        </div>
        <div className="scatter-controls">
          {pick("Horizontal axis", x, setX)}
          {pick("Vertical axis", y, setY)}
        </div>
      </div>
      <p className="panel-explanation">
        Each dot is one product. Colour shows its current behaviour group. This chart helps compare two inventory measures; visual distance alone does not prove why products behave differently.
      </p>
      <div className="scatter-chart-wrap">
        <svg
          viewBox="0 0 800 380"
          role="img"
          aria-label={`${FEATURES[x][1]} compared with ${FEATURES[y][1]}, coloured by behaviour group`}
        >
          <path d="M55 18V330H790" fill="none" stroke="#8a94a3" />
          <path d="M55 330H790" fill="none" stroke="#8a94a3" />
          {products.map((product, index) => {
            if (selectedGroup !== "all" && labels[index] !== selectedGroup) return null;
            const cx = 55 + (Number(product[FEATURES[x][0]]) / mx) * 720;
            const cy = 330 - (Number(product[FEATURES[y][0]]) / my) * 300;
            return (
              <circle
                key={String(product.sku_id)}
                r="3"
                opacity=".58"
                fill={color(labels[index])}
                cx={cx}
                cy={cy}
                tabIndex={0}
                role="img"
                aria-label={`${product.sku_id}: ${FEATURES[x][1]} ${formatNumber(Number(product[FEATURES[x][0]]), 2)}, ${FEATURES[y][1]} ${formatNumber(Number(product[FEATURES[y][0]]), 2)}`}
                onMouseEnter={() => setHovered({ sku: String(product.sku_id), x: cx, y: cy })}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered({ sku: String(product.sku_id), x: cx, y: cy })}
                onBlur={() => setHovered(null)}
              />
            );
          })}
          <text x="790" y="365" textAnchor="end">{FEATURES[x][1]} (maximum {formatNumber(mx, 2)})</text>
          <text x="55" y="14">{FEATURES[y][1]} (maximum {formatNumber(my, 2)})</text>
          {hovered && (
            <g aria-hidden="true">
              <rect x={Math.min(hovered.x + 7, 690)} y={Math.max(hovered.y - 28, 8)} width="104" height="24" rx="4" fill="#14213d"/>
              <text x={Math.min(hovered.x + 13, 696)} y={Math.max(hovered.y - 12, 24)} fill="#fff" fontSize="12">{hovered.sku}</text>
            </g>
          )}
        </svg>
      </div>
    </section>
  );
}

export default function ClusterExplorer() {
  const [query, setQuery] = useState("/clustering/run?n_clusters=3");
  const [selectedGroup, setSelectedGroup] = useState<number>();
  const [groupSearch, setGroupSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("average_monthly_demand");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>(query, "POST"),
  ]), [query]);

  useEffect(() => {
    setGroupSearch("");
  }, [selectedGroup]);

  const prepared = useMemo(() => {
    if (!data) return null;
    const [products, run] = data;
    if (!products.length) return null;
    const rows = profiles(products, run.cluster_labels);
    const overall = FEATURES.map(([key]) => average(products, key));
    const names = Object.fromEntries(rows.map((row) =>
      [row.id, friendlyGroupName(row.id, rows, overall)],
    )) as Record<number, string>;
    return { products, run, rows, overall, names };
  }, [data]);

  useEffect(() => {
    if (!prepared) return;
    const query = location.hash.split("?")[1];
    const group = query ? new URLSearchParams(query).get("group") : null;
    if (group === null) return;
    const groupId = Number(group);
    if (prepared.rows.some((row) => row.id === groupId)) setSelectedGroup(groupId);
  }, [location.hash, prepared]);

  useEffect(() => {
    if (!prepared) return;
    if (selectedGroup === undefined || !prepared.rows.some((row) => row.id === selectedGroup)) {
      setSelectedGroup(prepared.rows[0]?.id);
    }
  }, [prepared, selectedGroup]);

  if (!prepared) {
    return (
      <Page title="Inventory Behaviour Groups" note="Discover products with similar inventory patterns and understand how their demand, stock shortages, and supplier delivery times compare.">
        {error ? <Status error={error}/> : (
          data ? <div className="group-empty"><h2>No products are available</h2><p>Add or restore the inventory information before running a behaviour analysis.</p></div> : <Status/>
        )}
      </Page>
    );
  }

  const { products, run, rows, overall, names } = prepared;
  const activeGroup = selectedGroup !== undefined && rows.some((row) => row.id === selectedGroup)
    ? selectedGroup
    : rows[0].id;
  const activeProfile = rows.find((row) => row.id === activeGroup) || rows[0];

  const groupProducts = products
    .map((product, index) => ({ product, index }))
    .filter(({ index }) => run.cluster_labels[index] === activeGroup)
    .filter(({ product }) => String(product.sku_id).toLowerCase().includes(groupSearch.trim().toLowerCase()));

  const sortedGroupProducts = [...groupProducts].sort((a, b) => {
    const left = sortKey === "sku_id" ? String(a.product[sortKey]).toLowerCase() : Number(a.product[sortKey]);
    const right = sortKey === "sku_id" ? String(b.product[sortKey]).toLowerCase() : Number(b.product[sortKey]);
    if (left < right) return sortDirection === "asc" ? -1 : 1;
    if (left > right) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  const compareMetrics = [
    ["Average Monthly Demand", "average_monthly_demand", "units", 1],
    ["Monthly Sales Frequency", "sales_frequency_month", "times / month", 1],
    ["Demand Variability", "demand_variability_cv", "variability score", 2],
    ["Supplier Delivery Time", "supplier_lead_time_days", "days", 1],
    ["Stock Shortage Events", "stockout_events_12m", "events / 12 months", 1],
    ["Storage Volume", "storage_volume_litres", "litres", 1],
  ] as const;

  const exportName = (groupId: number) => names[groupId].replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  return (
    <div className="cluster-explorer">
      <Page
        title="Inventory Behaviour Groups"
        note="Discover products with similar inventory patterns and understand how their demand, stock shortages, and supplier delivery times compare."
      >
        <div className="group-summary-strip">
          <div><strong>{rows.length}</strong><span>behaviour groups identified</span></div>
          <div><strong>{products.length.toLocaleString()}</strong><span>products included in this analysis</span></div>
        </div>

        <section aria-labelledby="group-cards-heading">
          <div className="panel-heading group-cards-heading">
            <div>
              <p className="eyebrow">Current patterns</p>
              <h2 id="group-cards-heading">Choose a behaviour group</h2>
            </div>
          </div>
          <div className="group-card-grid">
            {rows.map((row) => {
              const percentage = products.length ? (row.size / products.length) * 100 : 0;
              const active = row.id === activeGroup;
              return (
                <button
                  type="button"
                  className={`group-card${active ? " active" : ""}`}
                  key={row.id}
                  style={{ borderTopColor: color(row.id) }}
                  onClick={() => setSelectedGroup(row.id)}
                  aria-pressed={active}
                >
                  <span className="group-card-heading">
                    <span className="group-color" style={{ background: color(row.id) }} />
                    <strong>{names[row.id]}</strong>
                  </span>
                  <span className="group-card-size"><strong>{row.size}</strong> products · {percentage.toFixed(1)}%</span>
                  <span className="group-card-metrics">
                    <span><small>Monthly demand</small><b>{formatNumber(row.avg[1])}</b></span>
                    <span><small>Demand variability</small><b>{formatNumber(row.avg[2], 2)}</b></span>
                    <span><small>Supplier delivery time</small><b>{formatNumber(row.avg[3])} days</b></span>
                    <span><small>Stock shortage events</small><b>{formatNumber(row.avg[4])}</b></span>
                  </span>
                  <span className="group-card-explanation">{groupExplanation(row.id, rows, overall)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="group-panel detail-panel" aria-labelledby="selected-group-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Selected behaviour group</p>
              <h2 id="selected-group-heading">{names[activeGroup]}</h2>
            </div>
            <span className="panel-count">{activeProfile.size} products · {(activeProfile.size / products.length * 100).toFixed(1)}%</span>
          </div>
          <p className="group-detail-summary">{groupExplanation(activeGroup, rows, overall)} Products within a group may still differ, and group membership is an analytical aid rather than a definitive business classification.</p>

          <h3 className="comparison-heading">How this group compares with all inventory data</h3>
          <div className="comparison-list">
            {compareMetrics.map(([label, key, unit, digits]) => {
              const groupValue = average(
                products.filter((_, index) => run.cluster_labels[index] === activeGroup),
                key,
              );
              const overallValue = overall[FEATURES.findIndex(([feature]) => feature === key)];
              const difference = overallValue ? ((groupValue - overallValue) / overallValue) * 100 : 0;
              const maxValue = Math.max(Math.abs(groupValue), Math.abs(overallValue), 1);
              return (
                <div className="comparison-row" key={key}>
                  <div className="comparison-label">
                    <strong>{label}</strong>
                    <span>{groupValue.toLocaleString(undefined, { maximumFractionDigits: digits })} {unit}</span>
                  </div>
                  <div className="comparison-bars" aria-label={`${label}: group ${formatNumber(groupValue, digits)} ${unit}; overall ${formatNumber(overallValue, digits)} ${unit}`}>
                    <div className="bar-line"><span>Group</span><i style={{ width: `${Math.max(4, groupValue / maxValue * 100)}%`, background: color(activeGroup) }}/></div>
                    <div className="bar-line overall"><span>Overall</span><i style={{ width: `${Math.max(4, overallValue / maxValue * 100)}%` }}/></div>
                  </div>
                  <span className={`difference ${difference > 0 ? "above" : difference < 0 ? "below" : ""}`}>
                    {difference === 0 ? "Near overall" : `${Math.abs(difference).toFixed(1)}% ${difference > 0 ? "above" : "below"} overall`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <Scatter products={products} labels={run.cluster_labels} selectedGroup={activeGroup}/>

        <section className="group-panel group-products" aria-labelledby="group-products-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Products in this group</p>
              <h2 id="group-products-heading">{names[activeGroup]}</h2>
            </div>
            <button
              type="button"
              className="export-button"
              onClick={() => download(`${exportName(activeGroup)}-products.csv`, [
                ["Product ID (SKU)", "Average Monthly Demand", "Monthly Sales Frequency", "Demand Variability", "Supplier Delivery Time (days)", "Stock Shortage Events (12 months)", "Storage Volume (litres)"],
                ...activeProfileGroupProducts(products, run.cluster_labels, activeGroup).map((product) => [
                  String(product.sku_id),
                  String(product.average_monthly_demand),
                  String(product.sales_frequency_month),
                  String(product.demand_variability_cv),
                  String(product.supplier_lead_time_days),
                  String(product.stockout_events_12m),
                  String(product.storage_volume_litres),
                ]),
              ])}
            >
              Download products
            </button>
          </div>
          <div className="group-product-toolbar">
            <label>
              <span>Search within this group</span>
              <input
                type="search"
                value={groupSearch}
                onChange={(event) => setGroupSearch(event.target.value)}
                placeholder="Search Product ID"
                aria-label="Search products within selected behaviour group"
              />
            </label>
            <label>
              <span>Sort by</span>
              <select
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value as SortKey)}
              >
                <option value="average_monthly_demand">Average monthly demand</option>
                <option value="sales_frequency_month">Monthly sales frequency</option>
                <option value="demand_variability_cv">Demand variability</option>
                <option value="supplier_lead_time_days">Supplier delivery time</option>
                <option value="stockout_events_12m">Stock shortage events</option>
                <option value="sku_id">Product ID (SKU)</option>
              </select>
            </label>
            <button type="button" className="sort-direction" onClick={() => setSortDirection((direction) => direction === "asc" ? "desc" : "asc")}>
              {sortDirection === "desc" ? "Highest first ↓" : "Lowest first ↑"}
            </button>
          </div>
          {sortedGroupProducts.length ? (
            <div className="scroll group-product-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Product ID (SKU)</th>
                    <th scope="col">Average Monthly Demand</th>
                    <th scope="col">Monthly Sales Frequency</th>
                    <th scope="col">Demand Variability</th>
                    <th scope="col">Supplier Delivery Time</th>
                    <th scope="col">Stock Shortage Events</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedGroupProducts.slice(0, 30).map(({ product }) => (
                    <tr key={String(product.sku_id)}>
                      <td><strong>{product.sku_id}</strong></td>
                      <td>{formatNumber(Number(product.average_monthly_demand))}</td>
                      <td>{formatNumber(Number(product.sales_frequency_month))}</td>
                      <td>{formatNumber(Number(product.demand_variability_cv), 2)}</td>
                      <td>{formatNumber(Number(product.supplier_lead_time_days), 0)} days</td>
                      <td>{formatNumber(Number(product.stockout_events_12m), 0)}</td>
                      <td><a className="table-action" href={`#products?sku=${encodeURIComponent(String(product.sku_id))}`}>View product</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="group-empty"><h3>No Product IDs match this search</h3><p>Clear or change the search to see products in this group.</p></div>
          )}
        </section>

        <section className="advanced-section" aria-label="Advanced analysis">
          <a className="advanced-link" href="#models">
            <span><small>For technical users</small><strong>Open Advanced Analysis</strong></span>
            <b aria-hidden="true">→</b>
          </a>
        </section>

        <p className="limitation-note">
          The groups are based on similarities in the available inventory data. They may overlap, and products within a group can still differ. Group membership is an analytical aid, not a definitive business classification.
        </p>
      </Page>
    </div>
  );
}

function activeProfileGroupProducts(products: Product[], labels: number[], groupId: number) {
  return products.filter((_, index) => labels[index] === groupId);
}
