import type { ReactNode } from "react";
import { api, color, getProducts, Product, profiles, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

type NumericKey =
  | "average_monthly_demand"
  | "sales_frequency_month"
  | "demand_variability_cv"
  | "supplier_lead_time_days"
  | "stockout_events_12m"
  | "storage_volume_litres";

const formatNumber = (value: number, digits = 1) =>
  Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : "Not available";

function percentile(values: number[], fraction: number) {
  const valid = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!valid.length) return 0;
  const index = (valid.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return valid[lower];
  return valid[lower] + (valid[upper] - valid[lower]) * (index - lower);
}

function average(products: Product[], key: NumericKey) {
  const values = products
    .map((product) => Number(product[key]))
    .filter((value) => Number.isFinite(value));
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
  return signals.length ? `${signals.slice(0, 2).join(" / ")}` : "Steadier Inventory Pattern";
}

function InsightCard({
  title,
  value,
  explanation,
  link,
  linkLabel,
}: {
  title: string;
  value: string;
  explanation: string;
  link: string;
  linkLabel: string;
}) {
  return (
    <article className="insight-summary-card">
      <p>{title}</p>
      <strong>{value}</strong>
      <span>{explanation}</span>
      <a href={link}>{linkLabel} <b aria-hidden="true">→</b></a>
    </article>
  );
}

function InsightSection({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="insights-section" aria-labelledby={id}>
      <div className="insights-section-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id}>{title}</h2>
      </div>
      <div className="insight-grid">{children}</div>
    </section>
  );
}

function InsightArticle({
  heading,
  observed,
  evidence,
  matters,
  link,
  linkLabel,
}: {
  heading: string;
  observed: string;
  evidence: string[];
  matters: string;
  link: string;
  linkLabel: string;
}) {
  return (
    <article className="insight-article">
      <h3>{heading}</h3>
      <dl>
        <div><dt>What we observed</dt><dd>{observed}</dd></div>
        <div><dt>Evidence</dt><dd><ul>{evidence.map((item) => <li key={item}>{item}</li>)}</ul></dd></div>
        <div><dt>Why it matters</dt><dd>{matters}</dd></div>
      </dl>
      <a className="text-link" href={link}>{linkLabel} <b aria-hidden="true">→</b></a>
    </article>
  );
}

export default function Insights() {
  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>("/clustering/run?n_clusters=3", "POST"),
  ]));

  if (!data) {
    return (
      <Page title="Inventory Insights" note="Discover important patterns in your inventory data and identify products and behaviour groups that may deserve closer attention.">
        <Status error={error}/>
      </Page>
    );
  }

  const [products, run] = data;
  if (!products.length) {
    return (
      <Page title="Inventory Insights" note="Discover important patterns in your inventory data and identify products and behaviour groups that may deserve closer attention.">
        <div className="insights-empty">
          <h2>No inventory insights are available</h2>
          <p>The current inventory data does not contain products to analyse.</p>
          <a className="primary-link" href="#dataset">View inventory data</a>
        </div>
      </Page>
    );
  }

  const validProducts = products.filter((product) =>
    ["average_monthly_demand", "sales_frequency_month", "demand_variability_cv", "supplier_lead_time_days", "stockout_events_12m"]
      .every((key) => Number.isFinite(Number(product[key]))),
  );

  if (!validProducts.length) {
    return (
      <Page title="Inventory Insights" note="Discover important patterns in your inventory data and identify products and behaviour groups that may deserve closer attention.">
        <div className="insights-empty">
          <h2>No usable inventory metrics</h2>
          <p>Insight calculations require valid demand, delivery-time, demand-change, and stock shortage values.</p>
        </div>
      </Page>
    );
  }

  const highDemandThreshold = percentile(validProducts.map((product) => Number(product.average_monthly_demand)), 0.75);
  const lowSalesThreshold = percentile(validProducts.map((product) => Number(product.sales_frequency_month)), 0.25);
  const highVariabilityThreshold = percentile(validProducts.map((product) => Number(product.demand_variability_cv)), 0.75);
  const longLeadThreshold = percentile(validProducts.map((product) => Number(product.supplier_lead_time_days)), 0.75);
  const frequentStockoutThreshold = percentile(validProducts.map((product) => Number(product.stockout_events_12m)), 0.75);

  const recordedStockouts = validProducts.filter((product) => Number(product.stockout_events_12m) > 0);
  const highDemand = validProducts.filter((product) => Number(product.average_monthly_demand) >= highDemandThreshold);
  const lowSales = validProducts.filter((product) => Number(product.sales_frequency_month) <= lowSalesThreshold);
  const highVariability = validProducts.filter((product) => Number(product.demand_variability_cv) >= highVariabilityThreshold);
  const frequentStockouts = validProducts.filter((product) => Number(product.stockout_events_12m) >= frequentStockoutThreshold && Number(product.stockout_events_12m) > 0);
  const longLead = validProducts.filter((product) => Number(product.supplier_lead_time_days) >= longLeadThreshold);
  const longLeadAndFrequentStockouts = validProducts.filter((product) =>
    Number(product.supplier_lead_time_days) >= longLeadThreshold &&
    Number(product.stockout_events_12m) >= frequentStockoutThreshold &&
    Number(product.stockout_events_12m) > 0,
  );

  const validLabels = validProducts.map((product) =>
    run.cluster_labels[products.indexOf(product)],
  );
  const groupProfiles = profiles(validProducts, validLabels);
  const overall = [
    average(validProducts, "storage_volume_litres" as NumericKey),
    average(validProducts, "average_monthly_demand"),
    average(validProducts, "demand_variability_cv"),
    average(validProducts, "supplier_lead_time_days"),
    average(validProducts, "stockout_events_12m"),
    average(validProducts, "storage_volume_litres"),
  ];
  const largestGroup = [...groupProfiles].sort((a, b) => b.size - a.size)[0];
  const highestVariabilityGroup = [...groupProfiles].sort((a, b) => b.avg[2] - a.avg[2])[0];
  const longestLeadGroup = [...groupProfiles].sort((a, b) => b.avg[3] - a.avg[3])[0];
  const highestStockoutGroup = [...groupProfiles].sort((a, b) => b.avg[4] - a.avg[4])[0];
  const overallDemand = average(validProducts, "average_monthly_demand");

  const stockoutList = frequentStockouts
    .slice()
    .sort((a, b) => Number(b.stockout_events_12m) - Number(a.stockout_events_12m))
    .slice(0, 5);
  const variabilityList = highVariability
    .slice()
    .sort((a, b) => Number(b.demand_variability_cv) - Number(a.demand_variability_cv))
    .slice(0, 5);
  const longLeadList = longLead
    .slice()
    .sort((a, b) => Number(b.supplier_lead_time_days) - Number(a.supplier_lead_time_days))
    .slice(0, 5);

  const total = validProducts.length;
  const pct = (count: number) => total ? `${(count / total * 100).toFixed(1)}%` : "0%";

  return (
    <div className="insights-page">
      <Page
        title="Inventory Insights"
        note="Discover important patterns in your inventory data and identify products and behaviour groups that may deserve closer attention."
      >
        <p className="insights-method-note">
          <strong>How “high” and “low” are identified:</strong> this page compares values with the upper quarter and lower quarter of the current inventory data. These are review thresholds, not automatic purchasing decisions.
        </p>

        <section className="insights-summary-grid" aria-label="Inventory insight summary">
          <InsightCard
            title="Products with recorded stock shortages"
            value={`${recordedStockouts.length.toLocaleString()} · ${pct(recordedStockouts.length)}`}
            explanation="Products with at least one stock shortage event"
            link="#products"
            linkLabel="Explore products"
          />
          <InsightCard
            title="High demand variability"
            value={`${highVariability.length.toLocaleString()} · ${pct(highVariability.length)}`}
            explanation={`Variability at or above ${formatNumber(highVariabilityThreshold, 2)}`}
            link="#products"
            linkLabel="Review products"
          />
          <InsightCard
            title="Longer supplier delivery times"
            value={`${longLead.length.toLocaleString()} · ${pct(longLead.length)}`}
            explanation={`Delivery time at or above ${formatNumber(longLeadThreshold, 0)} days`}
            link="#products"
            linkLabel="Review products"
          />
          {largestGroup && (
            <InsightCard
              title="Largest behaviour group"
              value={`${largestGroup.size.toLocaleString()} · ${(largestGroup.size / total * 100).toFixed(1)}%`}
              explanation={friendlyGroupName(largestGroup.id, groupProfiles, overall)}
              link={`#clusters?group=${largestGroup.id}`}
              linkLabel="Explore group"
            />
          )}
          <InsightCard
            title="Overall average monthly demand"
            value={formatNumber(overallDemand, 2)}
            explanation="Average across all products with usable values"
            link="#products"
            linkLabel="Explore products"
          />
        </section>

        <InsightSection id="demand-patterns" eyebrow="Demand" title="Demand Patterns">
          {highDemand.length > 0 && (
            <InsightArticle
              heading="A smaller group has comparatively high monthly demand"
              observed={`${highDemand.length} products have average monthly demand at or above ${formatNumber(highDemandThreshold, 1)}.`}
              evidence={[
                `${highDemand.length} of ${total} products (${pct(highDemand.length)}) meet this threshold.`,
                `Highest listed: ${[...highDemand].sort((a, b) => Number(b.average_monthly_demand) - Number(a.average_monthly_demand)).slice(0, 3).map((product) => `${product.sku_id} (${formatNumber(Number(product.average_monthly_demand), 1)})`).join(", ") || "Not available"}.`,
              ]}
              matters="These products may deserve closer review because their typical monthly demand is higher than most products in this inventory data."
              link="#products"
              linkLabel="Explore products"
            />
          )}
          {lowSales.length > 0 && (
            <InsightArticle
              heading="Some products have low monthly sales frequency"
              observed={`${lowSales.length} products are at or below ${formatNumber(lowSalesThreshold, 1)} sales occasions per month.`}
              evidence={[
                `${lowSales.length} of ${total} products (${pct(lowSales.length)}) are in the lower quarter of sales frequency.`,
                `Examples: ${[...lowSales].sort((a, b) => Number(a.sales_frequency_month) - Number(b.sales_frequency_month)).slice(0, 3).map((product) => `${product.sku_id} (${formatNumber(Number(product.sales_frequency_month), 1)})`).join(", ") || "Not available"}.`,
              ]}
              matters="Low recorded sales frequency may be relevant when reviewing whether inventory levels and replenishment patterns remain appropriate."
              link="#products"
              linkLabel="Review low-frequency products"
            />
          )}
          {highVariability.length > 0 && (
            <InsightArticle
              heading="Demand changes more noticeably for some products"
              observed={`${highVariability.length} products have demand variability at or above ${formatNumber(highVariabilityThreshold, 2)}.`}
              evidence={[
                `${highVariability.length} of ${total} products (${pct(highVariability.length)}) are in the upper quarter of demand variability.`,
                `Highest variability: ${variabilityList.map((product) => `${product.sku_id} (${formatNumber(Number(product.demand_variability_cv), 2)})`).join(", ") || "Not available"}.`,
              ]}
              matters="More changeable demand can make short-term inventory planning less predictable, but it does not by itself explain every stock shortage."
              link="#products"
              linkLabel="Review variable-demand products"
            />
          )}
        </InsightSection>

        <InsightSection id="stockout-patterns" eyebrow="Stock" title="Stock Shortage Patterns">
          {recordedStockouts.length > 0 && (
            <InsightArticle
              heading="Recorded stock shortages are present across the inventory"
              observed={`${recordedStockouts.length} products have at least one recorded stock shortage event.`}
              evidence={[
                `${recordedStockouts.length} of ${total} products (${pct(recordedStockouts.length)}) have a stock shortage count above zero.`,
                `${frequentStockouts.length} products (${pct(frequentStockouts.length)}) meet the frequent stock-shortage threshold of ${formatNumber(frequentStockoutThreshold, 0)} or more events.`,
              ]}
              matters="Stock shortage counts identify products worth investigating for inventory availability and replenishment patterns."
              link="#products"
              linkLabel="Explore stock shortage products"
            />
          )}
          {frequentStockouts.length > 0 && (
            <InsightArticle
              heading="Several products have comparatively frequent stock shortages"
              observed={`${frequentStockouts.length} products have ${formatNumber(frequentStockoutThreshold, 0)} or more stock shortage events.`}
              evidence={[
                `Top recorded values: ${stockoutList.map((product) => `${product.sku_id} (${formatNumber(Number(product.stockout_events_12m), 0)} events)`).join(", ") || "Not available"}.`,
              ]}
              matters="A higher observed count is a reason to inspect the product’s availability history; it is not proof of a specific underlying cause."
              link="#products"
              linkLabel="Review frequent stock shortages"
            />
          )}
        </InsightSection>

        <InsightSection id="lead-time-patterns" eyebrow="Supply" title="Supplier Delivery-Time Patterns">
          {longLead.length > 0 && (
            <InsightArticle
              heading="Some supplier delivery times are comparatively long"
              observed={`${longLead.length} products have supplier delivery times at or above ${formatNumber(longLeadThreshold, 0)} days.`}
              evidence={[
                `${longLead.length} of ${total} products (${pct(longLead.length)}) are in the upper quarter of supplier delivery time.`,
                `Longest listed: ${longLeadList.map((product) => `${product.sku_id} (${formatNumber(Number(product.supplier_lead_time_days), 0)} days)`).join(", ") || "Not available"}.`,
              ]}
              matters="Longer replenishment periods may make inventory review timing more important, especially for products with limited stock flexibility."
              link="#products"
              linkLabel="Review long delivery times"
            />
          )}
          {longLeadAndFrequentStockouts.length > 0 && (
            <InsightArticle
              heading="A combination of long delivery times and frequent stock shortages appears"
              observed={`${longLeadAndFrequentStockouts.length} products meet both long delivery-time and frequent stock-shortage thresholds.`}
              evidence={[
                `Long delivery threshold: ${formatNumber(longLeadThreshold, 0)} days; frequent stock-shortage threshold: ${formatNumber(frequentStockoutThreshold, 0)} events.`,
                `Affected Product IDs: ${[...longLeadAndFrequentStockouts].sort((a, b) =>
                  Number(b.supplier_lead_time_days) + Number(b.stockout_events_12m) -
                  (Number(a.supplier_lead_time_days) + Number(a.stockout_events_12m))
                ).slice(0, 5).map((product) => product.sku_id).join(", ") || "Not available"}.`,
              ]}
              matters="The combination is worth investigation together. The inventory data shows the overlap but does not prove that one condition caused the other."
              link="#products"
              linkLabel="Explore overlapping products"
            />
          )}
        </InsightSection>

        <InsightSection id="group-observations" eyebrow="Behaviour Groups" title="Behaviour Group Observations">
          {largestGroup && (
            <InsightArticle
              heading="One behaviour group contains the largest share"
              observed={`${friendlyGroupName(largestGroup.id, groupProfiles, overall)} contains ${largestGroup.size} products (${(largestGroup.size / total * 100).toFixed(1)}%).`}
              evidence={[
                `Largest group size: ${largestGroup.size} of ${total} products.`,
                `Average monthly demand: ${formatNumber(largestGroup.avg[1], 2)}.`,
              ]}
              matters="The distribution suggests which group is most common in the current inventory data, but group size alone does not indicate risk."
              link={`#clusters?group=${largestGroup.id}`}
              linkLabel="Explore behaviour groups"
            />
          )}
          {highestVariabilityGroup && (
            <InsightArticle
              heading="One group has the highest average demand variability"
              observed={`${friendlyGroupName(highestVariabilityGroup.id, groupProfiles, overall)} averages ${formatNumber(highestVariabilityGroup.avg[2], 2)} demand variability.`}
              evidence={[
                `Group size: ${highestVariabilityGroup.size} products (${(highestVariabilityGroup.size / total * 100).toFixed(1)}%).`,
                `Overall average: ${formatNumber(overall[2], 2)}.`,
              ]}
              matters="This pattern may be useful for inventory planning discussions because demand changes more on average in this group."
              link={`#clusters?group=${highestVariabilityGroup.id}`}
              linkLabel="Compare behaviour groups"
            />
          )}
          {longestLeadGroup && (
            <InsightArticle
              heading="One group has the longest average supplier delivery time"
              observed={`${friendlyGroupName(longestLeadGroup.id, groupProfiles, overall)} averages ${formatNumber(longestLeadGroup.avg[3], 1)} supplier delivery days.`}
              evidence={[
                `Group size: ${longestLeadGroup.size} products (${(longestLeadGroup.size / total * 100).toFixed(1)}%).`,
                `Overall average: ${formatNumber(overall[3], 1)} days.`,
              ]}
              matters="The difference can guide a review of replenishment patterns for this group, without assuming that every product needs the same response."
              link={`#clusters?group=${longestLeadGroup.id}`}
              linkLabel="Explore the group"
            />
          )}
          {highestStockoutGroup && (
            <InsightArticle
              heading="One group has the highest average stock shortage count"
              observed={`${friendlyGroupName(highestStockoutGroup.id, groupProfiles, overall)} averages ${formatNumber(highestStockoutGroup.avg[4], 2)} recorded stock shortage events per product.`}
              evidence={[
                `Group size: ${highestStockoutGroup.size} products (${(highestStockoutGroup.size / total * 100).toFixed(1)}%).`,
                `Overall average: ${formatNumber(overall[4], 2)} events.`,
              ]}
              matters="This group-level observation can help prioritize an availability review, not predict future stock shortages or recommend purchases."
              link={`#clusters?group=${highestStockoutGroup.id}`}
              linkLabel="Review behaviour groups"
            />
          )}
        </InsightSection>

        <p className="insights-limitation">
          <strong>Interpret with care:</strong> these findings describe the current inventory data. They do not establish causes, predict future outcomes, or provide purchasing recommendations.
        </p>
      </Page>
    </div>
  );
}
