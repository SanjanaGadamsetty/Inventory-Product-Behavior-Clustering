import { useEffect, useState } from "react";
import Dashboard from "./pages/Dashboard";
import DatasetExplorer from "./pages/DatasetExplorer";
import ProductExplorer from "./pages/ProductExplorer";
import ClusterExplorer from "./pages/ClusterExplorer";
import Insights from "./pages/Insights";
import ModelLab from "./pages/ModelLab";
import Reports from "./pages/Reports";

const pages = {
  dashboard: ["Overview", Dashboard],
  products: ["Products", ProductExplorer],
  clusters: ["Behaviour Groups", ClusterExplorer],
  insights: ["Insights", Insights],
  reports: ["Reports", Reports],
  models: ["Advanced Analysis", ModelLab],
  dataset: ["Inventory Data", DatasetExplorer],
} as const;

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  const route = hash.slice(1).split("?")[0];
  const key = (route in pages ? route : "dashboard") as keyof typeof pages;
  const View = pages[key][1];
  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <nav aria-label="Application navigation">
        <strong>Stockshelf</strong>
        <div className="primary-navigation">
          {(["dashboard", "products", "clusters", "insights", "reports"] as const).map((k) => {
            const [label] = pages[k];
            return (
              <a key={k} href={"#" + k} aria-current={k === key ? "page" : undefined}>{label}</a>
            );
          })}
        </div>
        <div className="secondary-navigation">
          <span>Technical</span>
          <a href="#models" aria-current={key === "models" ? "page" : undefined}>Advanced Analysis</a>
        </div>
      </nav>
      <main id="main-content"><View /></main>
    </div>
  );
}
