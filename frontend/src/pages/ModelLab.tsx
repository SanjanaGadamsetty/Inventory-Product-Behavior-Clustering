import { useMemo, useState } from "react";
import { api, color, getProducts, Product, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type Algorithm = "kmeans" | "agglomerative" | "dbscan";
type MetricKey = "silhouette_score" | "davies_bouldin_score" | "calinski_harabasz_score";

type Eval = {
  algorithm: string;
  total_products: number;
  n_clusters: number;
  noise_points: number;
  evaluation_scores: Record<MetricKey, number | null>;
};

type Experiment = {
  id: number;
  name: string;
  algorithm: Algorithm;
  config: string;
  eval: Eval;
  run: Run;
  products: Product[];
};

const algorithmNames: Record<Algorithm, string> = {
  kmeans: "K-Means",
  agglomerative: "Agglomerative",
  dbscan: "DBSCAN",
};

const metricDetails: { key: MetricKey; name: string; direction: string; description: string }[] = [
  {
    key: "silhouette_score",
    name: "How Clearly Groups Are Separated",
    direction: "Higher is generally preferable",
    description: "Technical name: Silhouette Score. It shows how closely a product resembles its assigned group compared with other groups.",
  },
  {
    key: "davies_bouldin_score",
    name: "How Much Groups Overlap",
    direction: "Lower is generally preferable",
    description: "Technical name: Davies-Bouldin Index. It measures similarity between groups. Lower values indicate less overlap.",
  },
  {
    key: "calinski_harabasz_score",
    name: "How Distinct Groups Are",
    direction: "Higher is generally preferable",
    description: "Technical name: Calinski-Harabasz Index. It compares separation between groups with variation within groups.",
  },
];

const formatMetric = (value: number | null | undefined) =>
  value === null || value === undefined || !Number.isFinite(value) ? "Not available" : value.toFixed(4);

function MetricTooltip({ name, direction, description }: { name: string; direction: string; description: string }) {
  return (
    <span className="ml-tooltip" tabIndex={0} aria-label={`${name}. ${direction}. ${description}`}>
      i
      <span className="ml-tooltip-content" role="tooltip">
        <strong>{name}</strong>
        <b>{direction}</b>
        {description}
      </span>
    </span>
  );
}

function DistributionChart({ experiment }: { experiment: Experiment }) {
  const counts = new Map<number, number>();
  experiment.run.cluster_labels.forEach((label) => counts.set(label, (counts.get(label) || 0) + 1));
  const entries = [...counts.entries()].sort((a, b) => a[0] - b[0]);
  const total = experiment.run.cluster_labels.length;
  return (
    <section className="ml-panel" aria-labelledby="distribution-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Behaviour group distribution</p>
          <h2 id="distribution-heading">Products assigned to each group</h2>
        </div>
        <span className="panel-count">{total} assigned products</span>
      </div>
      <div className="ml-distribution" role="img" aria-label="Product distribution by behaviour group">
        {entries.map(([label, count]) => {
          const percentage = total ? count / total * 100 : 0;
          const displayLabel = label === -1 ? "Not assigned" : `Group ${label + 1}`;
          return (
            <div
              key={label}
              className="ml-distribution-segment"
              style={{ flexBasis: `${percentage}%`, background: label === -1 ? "#9aa4b5" : color(label) }}
              title={`${displayLabel}: ${count} products (${percentage.toFixed(1)}%)`}
              tabIndex={0}
              aria-label={`${displayLabel}: ${count} products, ${percentage.toFixed(1)} percent`}
            >
              {percentage >= 12 && <strong>{percentage.toFixed(0)}%</strong>}
            </div>
          );
        })}
      </div>
      <div className="ml-legend">
        {entries.map(([label, count]) => (
          <span key={label}>
            <i style={{ background: label === -1 ? "#9aa4b5" : color(label) }} />
            {label === -1 ? "Not assigned" : `Group ${label + 1}`} · {count} ({(count / total * 100).toFixed(1)}%)
          </span>
        ))}
      </div>
    </section>
  );
}

function ScatterPlot({ experiment }: { experiment: Experiment }) {
  const [x, setX] = useState("average_monthly_demand");
  const [y, setY] = useState("demand_variability_cv");
  const [hovered, setHovered] = useState<{ sku: string; cx: number; cy: number }>();

  const axes: [string, string, string][] = [
    ["average_monthly_demand", "Average Monthly Demand", "units"],
    ["sales_frequency_month", "Monthly Sales Frequency", "times / month"],
    ["demand_variability_cv", "Demand Variability", "score"],
    ["supplier_lead_time_days", "Supplier Delivery Time", "days"],
    ["stockout_events_12m", "Stock Shortage Events", "events / 12 months"],
  ];

  const maxX = Math.max(...experiment.products.map((product) => Number(product[x]) || 0), 1);
  const maxY = Math.max(...experiment.products.map((product) => Number(product[y]) || 0), 1);

  return (
    <section className="ml-panel" aria-labelledby="scatter-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Measured inventory comparison</p>
          <h2 id="scatter-heading">Product distribution by two measured attributes</h2>
        </div>
        <div className="ml-axis-controls">
          <label>Horizontal axis
            <select value={x} onChange={(event) => setX(event.target.value)}>
              {axes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label>Vertical axis
            <select value={y} onChange={(event) => setY(event.target.value)}>
              {axes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="panel-explanation">
        Each dot is one product. Position uses the two selected raw attributes and colour uses the experiment's assigned groups.
        This is not a dimension-reduced or projected view; visual distance is not proof of business similarity.
      </p>
      <div className="ml-scatter-wrap">
        <svg viewBox="0 0 800 380" role="img" aria-label={`Product scatter plot of ${x} against ${y}`}>
          <path d="M55 18V330H790M55 330H790" fill="none" stroke="#8a94a3"/>
          {experiment.products.map((product, index) => {
            const cx = 55 + (Number(product[x]) / maxX) * 720;
            const cy = 330 - (Number(product[y]) / maxY) * 300;
            const label = experiment.run.cluster_labels[index];
            return (
              <circle
                key={String(product.sku_id)}
                cx={cx}
                cy={cy}
                r="2.8"
                opacity=".58"
                fill={label === -1 ? "#9aa4b5" : color(label)}
                tabIndex={0}
                aria-label={`${product.sku_id}, ${x}: ${product[x]}, ${y}: ${product[y]}`}
                onMouseEnter={() => setHovered({ sku: String(product.sku_id), cx, cy })}
                onMouseLeave={() => setHovered(undefined)}
                onFocus={() => setHovered({ sku: String(product.sku_id), cx, cy })}
                onBlur={() => setHovered(undefined)}
              />
            );
          })}
          <text x="790" y="365" textAnchor="end">{axes.find(([key]) => key === x)?.[1]} (maximum {maxX})</text>
          <text x="55" y="14">{axes.find(([key]) => key === y)?.[1]} (maximum {maxY})</text>
          {hovered && (
            <g>
              <rect x={Math.min(hovered.cx + 7, 690)} y={Math.max(hovered.cy - 28, 8)} width="104" height="24" rx="4" fill="#14213d"/>
              <text x={Math.min(hovered.cx + 13, 696)} y={Math.max(hovered.cy - 12, 24)} fill="#fff" fontSize="12">{hovered.sku}</text>
            </g>
          )}
        </svg>
      </div>
    </section>
  );
}

export default function ModelLab() {
  const [algorithm, setAlgorithm] = useState<Algorithm>("kmeans");
  const [clusters, setClusters] = useState(3);
  const [linkage, setLinkage] = useState("ward");
  const [eps, setEps] = useState(1.5);
  const [minSamples, setMinSamples] = useState(5);
  const [history, setHistory] = useState<Experiment[]>([]);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string>();

  const defaults = useLoad(() => Promise.all([
    api<Eval>("/evaluation/run?algorithm=kmeans"),
    api<Eval>("/evaluation/run?algorithm=agglomerative"),
    api<Eval>("/evaluation/run?algorithm=dbscan"),
  ]));

  const latest = history[0];

  const runExperiment = async () => {
    setRunError(undefined);
    if (algorithm === "kmeans" || algorithm === "agglomerative") {
      if (!Number.isInteger(clusters) || clusters < 2 || clusters > 8) {
        setRunError("Number of groups must be a whole number from 2 to 8.");
        return;
      }
    }
    if (algorithm === "dbscan" && (!Number.isFinite(eps) || eps < 0.1 || eps > 10)) {
      setRunError("Epsilon must be from 0.1 to 10.");
      return;
    }
    if (algorithm === "dbscan" && (!Number.isInteger(minSamples) || minSamples < 1 || minSamples > 100)) {
      setRunError("Minimum samples must be a whole number from 1 to 100.");
      return;
    }

    setRunning(true);
    try {
      const clusteringUrl =
        algorithm === "kmeans"
          ? `/clustering/run?n_clusters=${clusters}`
          : algorithm === "agglomerative"
            ? `/clustering/run/agglomerative?n_clusters=${clusters}&linkage=${encodeURIComponent(linkage)}`
            : `/clustering/run/dbscan?eps=${eps}&min_samples=${minSamples}`;
      const evaluationUrl =
        algorithm === "kmeans"
          ? `/evaluation/run?algorithm=kmeans&n_clusters=${clusters}`
          : algorithm === "agglomerative"
            ? `/evaluation/run?algorithm=agglomerative&n_clusters=${clusters}&linkage=${encodeURIComponent(linkage)}`
            : `/evaluation/run?algorithm=dbscan&eps=${eps}&min_samples=${minSamples}`;

      const [products, run, evaluation] = await Promise.all([
        getProducts(),
        api<Run>(clusteringUrl, "POST"),
        api<Eval>(evaluationUrl),
      ]);
      const config =
        algorithm === "kmeans"
          ? `${clusters} groups`
          : algorithm === "agglomerative"
            ? `${clusters} groups · ${linkage} linkage`
            : `epsilon ${eps} · minimum samples ${minSamples}`;
      const experiment: Experiment = {
        id: Date.now(),
        name: algorithmNames[algorithm],
        algorithm,
        config,
        eval: evaluation,
        run,
        products,
      };
      setHistory((current) => [experiment, ...current].slice(0, 8));
    } catch (caught) {
      setRunError(caught instanceof Error ? caught.message : "The experiment could not be run.");
    } finally {
      setRunning(false);
    }
  };

  const defaultRows = useMemo(() => defaults.data || [], [defaults.data]);

  return (
    <div className="advanced-analysis">
      <Page
        title="Advanced Analysis"
        note="Explore grouping methods, adjust analysis settings, and compare how different approaches identify inventory behaviour patterns."
      >
        <div className="technical-banner">
          <strong>Technical workspace</strong>
          <span>This section is intended for users comparing analysis methods and settings.</span>
        </div>

        <section className="ml-config" aria-labelledby="configuration-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Experiment setup</p>
              <h2 id="configuration-heading">Configure and run an analysis</h2>
            </div>
          </div>
          <div className="ml-config-grid">
            <label>
              <span>Grouping method</span>
              <select value={algorithm} onChange={(event) => setAlgorithm(event.target.value as Algorithm)}>
                <option value="kmeans">K-Means</option>
                <option value="agglomerative">Agglomerative Clustering</option>
                <option value="dbscan">DBSCAN</option>
              </select>
            </label>
            {algorithm === "dbscan" ? (
              <>
                <label>
                  <span>Epsilon</span>
                  <input type="number" min="0.1" max="10" step="0.1" value={eps} onChange={(event) => setEps(+event.target.value)} />
                  <small>Neighbourhood radius; higher values connect more distant products.</small>
                </label>
                <label>
                  <span>Minimum samples</span>
                  <input type="number" min="1" max="100" step="1" value={minSamples} onChange={(event) => setMinSamples(+event.target.value)} />
                  <small>Minimum nearby products required to form a dense group.</small>
                </label>
              </>
            ) : (
              <>
                <label>
                  <span>Number of groups</span>
                  <input type="number" min="2" max="8" step="1" value={clusters} onChange={(event) => setClusters(+event.target.value)} />
                  <small>Choose from 2 to 8 assigned groups.</small>
                </label>
                {algorithm === "agglomerative" && (
                  <label>
                    <span>Linkage</span>
                    <select value={linkage} onChange={(event) => setLinkage(event.target.value)}>
                      <option value="ward">Ward</option>
                      <option value="complete">Complete</option>
                      <option value="average">Average</option>
                      <option value="single">Single</option>
                    </select>
                    <small>Controls how distances between groups are calculated.</small>
                  </label>
                )}
              </>
            )}
          </div>
          <button type="button" className="primary ml-run" onClick={runExperiment} disabled={running}>
            {running ? "Identifying behaviour groups…" : "Identify behaviour groups"}
          </button>
          {runError && <p className="ml-error" role="alert">{runError}</p>}
        </section>

        <section className="ml-panel" aria-labelledby="comparison-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Default comparison</p>
              <h2 id="comparison-heading">Grouping method results</h2>
            </div>
          </div>
          {!defaultRows.length ? (
            <Status error={defaults.error}/>
          ) : (
            <div className="scroll ml-table-scroll">
              <table className="ml-table">
                <thead>
                  <tr>
                    <th scope="col">Grouping method</th>
                    <th scope="col">Groups</th>
                    <th scope="col">Products not assigned</th>
                    {metricDetails.map((metric) => (
                      <th scope="col" key={metric.key}>
                        {metric.name}
                        <MetricTooltip name={metric.name} direction={metric.direction} description={metric.description}/>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {defaultRows.map((row) => (
                    <tr key={row.algorithm}>
                      <td><strong>{algorithmNames[row.algorithm as Algorithm] || row.algorithm}</strong></td>
                      <td>{row.n_clusters}</td>
                      <td>{row.algorithm === "dbscan" ? row.noise_points : "Not applicable"}</td>
                      {metricDetails.map((metric) => <td key={metric.key}>{formatMetric(row.evaluation_scores[metric.key])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {latest && (
          <>
            <DistributionChart experiment={latest}/>
            <section className="ml-panel" aria-labelledby="latest-heading">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Latest experiment</p>
                  <h2 id="latest-heading">{latest.name} · {latest.config}</h2>
                </div>
                <span className="panel-count">{latest.run.total_products || latest.products.length} products</span>
              </div>
              <div className="ml-metric-grid">
                {metricDetails.map((metric) => (
                  <article className="ml-metric-card" key={metric.key}>
                    <p>{metric.name} <MetricTooltip name={metric.name} direction={metric.direction} description={metric.description}/></p>
                    <strong>{formatMetric(latest.eval.evaluation_scores[metric.key])}</strong>
                    <span>{metric.direction}</span>
                  </article>
                ))}
                {latest.algorithm === "dbscan" && (
                  <article className="ml-metric-card">
                    <p>Products not assigned</p>
                    <strong>{latest.eval.noise_points}</strong>
                    <span>Products not placed into a behaviour group by this method</span>
                  </article>
                )}
              </div>
              <details className="technical-details">
                <summary>View technical configuration</summary>
                <dl>
                  <div><dt>Grouping method</dt><dd>{latest.name}</dd></div>
                  <div><dt>Configuration</dt><dd>{latest.config}</dd></div>
                  <div><dt>Assigned products</dt><dd>{latest.products.length}</dd></div>
                  <div><dt>Identified groups</dt><dd>{latest.eval.n_clusters}</dd></div>
                  <div><dt>Products not assigned</dt><dd>{latest.algorithm === "dbscan" ? latest.eval.noise_points : "Not applicable"}</dd></div>
                  <div><dt>Measurement adjustment</dt><dd>Available measurements were adjusted to a common scale before grouping.</dd></div>
                </dl>
              </details>
            </section>
            <ScatterPlot experiment={latest}/>
          </>
        )}

        {history.length > 1 && (
          <section className="ml-panel" aria-labelledby="history-heading">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Session history</p>
                <h2 id="history-heading">Recent experiments</h2>
              </div>
              <span className="panel-count">Session only</span>
            </div>
            <div className="scroll ml-table-scroll">
              <table className="ml-table">
                <thead>
                  <tr>
                    <th scope="col">Experiment</th>
                    <th scope="col">Configuration</th>
                    <th scope="col">Groups</th>
                    <th scope="col">Not assigned</th>
                    <th scope="col">Group separation</th>
                    <th scope="col">Group overlap</th>
                    <th scope="col">Group distinctness</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((experiment) => (
                    <tr key={experiment.id}>
                      <td><strong>{experiment.name}</strong></td>
                      <td>{experiment.config}</td>
                      <td>{experiment.eval.n_clusters}</td>
                      <td>{experiment.algorithm === "dbscan" ? experiment.eval.noise_points : "Not applicable"}</td>
                      <td>{formatMetric(experiment.eval.evaluation_scores.silhouette_score)}</td>
                      <td>{formatMetric(experiment.eval.evaluation_scores.davies_bouldin_score)}</td>
                      <td>{formatMetric(experiment.eval.evaluation_scores.calinski_harabasz_score)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="ml-panel metric-guide" aria-labelledby="metric-guide-heading">
          <h2 id="metric-guide-heading">How to interpret these metrics</h2>
          <p>These measures should be interpreted together. Results depend on the inventory data and how measurements are adjusted, and different grouping methods can produce different behaviour groups.</p>
          <div className="metric-guide-grid">
            {metricDetails.map((metric) => (
              <article key={metric.key}>
                <strong>{metric.name}</strong>
                <span>{metric.direction}</span>
                <p>{metric.description}</p>
              </article>
            ))}
          </div>
          <p className="ml-caution">A higher or lower score does not automatically mean a better business outcome. Evaluation metrics are analytical aids, not definitive proof of a better inventory strategy.</p>
        </section>
      </Page>
    </div>
  );
}
