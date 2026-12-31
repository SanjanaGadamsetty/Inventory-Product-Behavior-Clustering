import { api, color, getProducts, Product, profiles, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type Summary = {
  data: {
    total_products: number;
  };
};

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });

function Icon({ name }: { name: "products" | "groups" | "stockouts" | "variability" | "explore" | "compare" | "report" | "advanced" }) {
  const paths = {
    products: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M8 5v14"/></>,
    groups: <><circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><circle cx="12" cy="16" r="3"/><path d="M10.5 10.5l-1 3M13.5 10.5l1 3M11 8h2"/></>,
    stockouts: <><path d="M12 3L3 20h18L12 3z"/><path d="M12 9v5M12 17h.01"/></>,
    variability: <><path d="M3 18l5-5 4 3 8-9"/><path d="M16 7h4v4"/></>,
    explore: <><circle cx="11" cy="11" r="7"/><path d="M16 16l5 5M8 11h6M11 8v6"/></>,
    compare: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
    report: <><path d="M5 3h10l4 4v14H5z"/><path d="M15 3v5h5M8 12h8M8 16h8"/></>,
    advanced: <><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></>,
  };
  return <svg className="dashboard-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function MetricCard({ icon, title, value, explanation, detail }: {
  icon: "products" | "groups" | "stockouts" | "variability";
  title: string;
  value: string;
  explanation: string;
  detail: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-icon"><Icon name={icon}/></div>
      <div>
        <p className="metric-title">{title}</p>
        <strong className="metric-value">{value}</strong>
        <p className="metric-explanation">{explanation}</p>
        <p className="metric-detail">{detail}</p>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>("/clustering/run?n_clusters=3", "POST"),
    api<Summary>("/dataset/summary"),
  ]));

  if (!data) return (
    <Page title="Inventory Overview" note="Understanding how your products behave and where to focus next.">
      <Status error={error}/>
    </Page>
  );

  const [products, run, summary] = data;
  if (!products.length) {
    return (
      <Page title="Inventory Overview" note="Understanding how your products behave and where to focus next.">
        <div className="dashboard-empty">
          <h2>No inventory data is available</h2>
          <p>Add or restore the inventory information before running an analysis.</p>
          <a className="primary-link" href="#dataset">View inventory data</a>
        </div>
      </Page>
    );
  }

  const groups = profiles(products, run.cluster_labels);
  const stockoutValues = products.map((product) => Number(product.stockout_events_12m));
  const variabilityValues = products.map((product) => Number(product.demand_variability_cv));
  const leadValues = products.map((product) => Number(product.supplier_lead_time_days));
  const stockoutMedian = median(stockoutValues);
  const variabilityMedian = median(variabilityValues);
  const leadMedian = median(leadValues);
  const stockoutThreshold = 2;
  const frequentStockouts = products.filter((product) => Number(product.stockout_events_12m) >= stockoutThreshold).length;
  const highVariability = products.filter((product) => Number(product.demand_variability_cv) > variabilityMedian).length;

  const attention = products.map((product) => {
    const reasons: string[] = [];
    const stockouts = Number(product.stockout_events_12m);
    const variability = Number(product.demand_variability_cv);
    const lead = Number(product.supplier_lead_time_days);
    if (stockouts >= stockoutThreshold) reasons.push(`Recorded ${stockouts} stock shortage events`);
    if (variability > variabilityMedian) reasons.push(`Demand variability is ${number(variability)} (typical middle value ${number(variabilityMedian)})`);
    if (lead > leadMedian) reasons.push(`Supplier delivery time is ${number(lead)} days (typical middle value ${number(leadMedian)} days)`);
    return { product, reasons, stockouts, variability, lead };
  }).filter((item) => item.reasons.length)
    .sort((a, b) => b.stockouts - a.stockouts || b.variability - a.variability || b.lead - a.lead)
    .slice(0, 6);

  const groupDetails = groups.map((group) => {
    const stockouts = group.avg[4];
    const variability = group.avg[2];
    const lead = group.avg[3];
    let label = "Steadier operations";
    if (stockouts >= stockoutThreshold && variability > variabilityMedian) label = "Variable demand and stock shortage watch";
    else if (variability > variabilityMedian) label = "Variable demand";
    else if (stockouts >= stockoutThreshold) label = "More frequent stock shortages";
    else if (lead > leadMedian) label = "Longer supplier delivery times";
    return { ...group, label };
  });

  const largestGroup = [...groupDetails].sort((a, b) => b.size - a.size)[0];
  const overallDescription = largestGroup.size / products.length >= 0.5
    ? `${largestGroup.label} is the largest behaviour pattern.`
    : "Products are spread across several behaviour patterns.";

  return (
    <div className="dashboard">
      <Page
        title="Inventory Overview"
        note="Understand how your products behave and discover patterns that can help you manage inventory better."
      >
        <section className="dashboard-welcome" aria-label="Analysis status">
          <div>
            <span className="status-pill"><i/>Analysis ready</span>
            <p className="welcome-description">{overallDescription} This overview uses {summary.data.total_products.toLocaleString()} products from the current inventory data.</p>
          </div>
          <a className="primary-link" href="#products">Explore inventory <span aria-hidden="true">→</span></a>
        </section>

        <section className="metrics-grid" aria-label="Inventory summary">
          <MetricCard
            icon="products"
            title="Total Products Analysed"
            value={products.length.toLocaleString()}
            explanation="Products included in the current analysis"
            detail="Based on the current inventory information"
          />
          <MetricCard
            icon="groups"
            title="Behaviour Groups Identified"
            value={String(groups.length)}
            explanation="Different patterns found across products"
            detail="Products are grouped for easier review"
          />
          <MetricCard
            icon="stockouts"
            title="Products with Frequent Stock Shortages"
            value={frequentStockouts.toLocaleString()}
            explanation="Recorded 2 or more stock shortage events"
            detail="Transparent threshold across the past 12 months"
          />
          <MetricCard
            icon="variability"
            title="Products with High Demand Variability"
            value={highVariability.toLocaleString()}
            explanation="Demand variability above the typical middle value"
            detail={`Typical middle value: ${number(variabilityMedian)}`}
          />
        </section>

        <section className="dashboard-panel" aria-labelledby="behaviour-overview">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Inventory behaviour</p>
              <h2 id="behaviour-overview">How products are distributed</h2>
            </div>
            <span className="panel-count">{products.length} products</span>
          </div>
          <div className="distribution-chart" role="img" aria-label="Product distribution across behaviour groups">
            {groupDetails.map((group) => {
              const percentage = products.length ? (group.size / products.length) * 100 : 0;
              return (
                <div
                  className="distribution-segment"
                  key={group.id}
                  style={{ flexBasis: `${percentage}%`, background: color(group.id) }}
                  title={`${group.label}: ${group.size} products (${percentage.toFixed(1)}%)`}
                  tabIndex={0}
                  aria-label={`${group.label}: ${group.size} products, ${percentage.toFixed(1)} percent`}
                >
                  {percentage >= 12 && <strong>{percentage.toFixed(0)}%</strong>}
                </div>
              );
            })}
          </div>
          <div className="chart-legend" aria-label="Behaviour group legend">
            {groupDetails.map((group) => {
              const percentage = products.length ? (group.size / products.length) * 100 : 0;
              return (
                <div className="legend-item" key={group.id}>
                  <span className="legend-swatch" style={{ background: color(group.id) }} />
                  <span><strong>{group.label}</strong><small>{group.size} products · {percentage.toFixed(1)}%</small></span>
                </div>
              );
            })}
          </div>
          <p className="panel-explanation">This chart shows how the current products are divided into the identified behaviour patterns. Counts and percentages are calculated from the latest analysis.</p>
        </section>

        <section className="dashboard-panel" aria-labelledby="attention-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Items for review</p>
              <h2 id="attention-heading">Attention needed</h2>
            </div>
            {attention.length > 0 && <a className="text-link" href="#products">View all products</a>}
          </div>
          {attention.length ? (
            <div className="attention-list">
              {attention.map((item) => (
                <article className="attention-item" key={item.product.sku_id}>
                  <div className="attention-sku">
                    <span className="sku-mark"><Icon name="stockouts"/></span>
                    <div><strong>{item.product.sku_id}</strong><small>Investigation signal</small></div>
                  </div>
                  <div className="attention-reasons">
                    {item.reasons.map((reason) => <span key={reason}>{reason}</span>)}
                  </div>
                  <a
                    className="detail-link"
                    href={`#products?sku=${encodeURIComponent(String(item.product.sku_id))}`}
                    aria-label={`View details for ${item.product.sku_id}`}
                  >View details</a>
                </article>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty inline-empty">
              <h3>No items meet the review signals</h3>
              <p>None of the current products meet the transparent stock shortage, demand change, or delivery-time signals.</p>
            </div>
          )}
          <p className="panel-explanation"><strong>Review only:</strong> these signals highlight products for further investigation. They are not purchase or shortage recommendations.</p>
        </section>

        <section aria-labelledby="next-heading">
          <div className="panel-heading quick-heading">
            <div>
              <p className="eyebrow">Continue exploring</p>
              <h2 id="next-heading">What would you like to explore next?</h2>
            </div>
          </div>
          <div className="quick-grid">
            <a className="quick-card" href="#products">
              <span className="quick-icon"><Icon name="explore"/></span>
              <span><strong>Explore Products</strong><small>Search and understand individual products.</small></span>
              <b aria-hidden="true">→</b>
            </a>
            <a className="quick-card" href="#clusters">
              <span className="quick-icon"><Icon name="compare"/></span>
              <span><strong>Explore Behaviour Groups</strong><small>Compare products with similar patterns.</small></span>
              <b aria-hidden="true">→</b>
            </a>
            <a className="quick-card" href="#reports">
              <span className="quick-icon"><Icon name="report"/></span>
              <span><strong>View Reports</strong><small>Access available inventory analysis reports.</small></span>
              <b aria-hidden="true">→</b>
            </a>
            <a className="quick-card" href="#models">
              <span className="quick-icon"><Icon name="advanced"/></span>
              <span><strong>Advanced Analysis</strong><small>Explore technical comparisons and settings.</small></span>
              <b aria-hidden="true">→</b>
            </a>
          </div>
        </section>
      </Page>
    </div>
  );
}
