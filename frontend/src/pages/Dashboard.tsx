import { api, color, getProducts, profiles, Run } from "../api";
import { Page, Status, useLoad } from "../ui";

const times = (n: number) => (n === 1 ? "once" : `${n} times`);

export default function Dashboard() {
  const { data, error } = useLoad(() => Promise.all([
    getProducts(),
    api<Run>("/clustering/run?n_clusters=3", "POST"),
  ]));

  const title = "Your stock at a glance";
  const note = "See which products keep running out, and what kinds of products you have.";

  if (!data) return <Page title={title} note={note}><Status error={error}/></Page>;

  const [products, run] = data;
  if (!products.length) {
    return (
      <Page title={title} note={note}>
        <div className="dashboard-empty">
          <h2>There are no products to show yet</h2>
          <p>Add your product list, then open this page again.</p>
        </div>
      </Page>
    );
  }

  const total = products.length;
  const ranOut = (p: (typeof products)[number]) => Number(p.stockout_events_12m);
  const repeat = products.filter((p) => ranOut(p) >= 2);
  const worst = [...repeat].sort((a, b) => ranOut(b) - ranOut(a)).slice(0, 5);

  // Name each group by what makes it different: how much it sells, then how much space it takes.
  const overall = (key: string) => products.reduce((sum, p) => sum + Number(p[key]), 0) / total;
  const sales = overall("average_monthly_demand");
  const space = overall("storage_volume_litres");
  const groups = profiles(products, run.cluster_labels).map((g) => {
    const [, wanted, , wait, , litres] = g.avg;
    const seller = wanted > sales * 1.25 ? "Popular" : wanted < sales * 0.85 ? "Slower-selling" : "Average-selling";
    const size = litres > space * 1.25 ? "big" : litres < space * 0.75 ? "small" : "medium-sized";
    return { ...g, label: `${seller}, ${size} items`, wanted, wait, litres };
  });

  return (
    <div className="dashboard simple">
      <Page title={title} note={note}>
        <section className="answer" aria-label="Main message">
          <strong>{repeat.length.toLocaleString()}</strong>
          <p>of your {total.toLocaleString()} products <b>ran out 2 or more times</b> in the last 12 months. Start by checking these.</p>
        </section>

        <section className="dashboard-panel" aria-labelledby="check">
          <h2 id="check">Check these first</h2>
          {worst.length ? (
            <ul className="check-list">
              {worst.map((p) => (
                <li key={p.sku_id}>
                  <div>
                    <strong>Product {p.sku_id}</strong>
                    <span>Ran out {times(ranOut(p))} in the last year. New stock takes about {Math.round(Number(p.supplier_lead_time_days))} days to arrive.</span>
                  </div>
                  <a className="primary-link" href={`#products?sku=${encodeURIComponent(p.sku_id)}`}>See this product</a>
                </li>
              ))}
            </ul>
          ) : <p>Good news: no product ran out more than once.</p>}
          <p className="panel-explanation">This list is a reminder to look. It does not order anything for you.</p>
        </section>

        <section className="dashboard-panel" aria-labelledby="kinds">
          <h2 id="kinds">Your {groups.length} kinds of products</h2>
          <p>The computer put similar products together. A longer bar means more products.</p>
          <ul className="kinds">
            {groups.map((g) => (
              <li key={g.id}>
                <strong>{g.label}</strong>
                <div className="kind-bar"><i style={{ width: `${(g.size / total) * 100}%`, background: color(g.id) }}/></div>
                <span>{g.size.toLocaleString()} products (Behaviour Group {g.id + 1})</span>
                <span>On average, about {Math.round(g.wanted)} wanted each month, and {Math.round(g.wait)} days for new stock to arrive.</span>
              </li>
            ))}
          </ul>
          <a className="text-link" href="#clusters">Look inside each group</a>
        </section>
      </Page>
    </div>
  );
}