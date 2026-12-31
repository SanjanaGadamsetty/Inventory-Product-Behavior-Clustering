import { useEffect, useState } from "react";
import Dashboard from "./pages/Dashboard";
import DatasetExplorer from "./pages/DatasetExplorer";
import ProductExplorer from "./pages/ProductExplorer";
import ClusterExplorer from "./pages/ClusterExplorer";
import ModelLab from "./pages/ModelLab";
import Reports from "./pages/Reports";

const pages = {
  dashboard: ["Dashboard", Dashboard], products: ["Products", ProductExplorer],
  clusters: ["Clusters", ClusterExplorer], models: ["Model lab", ModelLab],
  dataset: ["Dataset", DatasetExplorer], reports: ["Reports", Reports],
} as const;

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  const key = (hash.slice(1) in pages ? hash.slice(1) : "dashboard") as keyof typeof pages;
  const View = pages[key][1];
  return (
    <div className="app">
      <nav>
        <strong>Stockshelf</strong>
        {Object.entries(pages).map(([k, [label]]) => (
          <a key={k} href={"#" + k} aria-current={k === key ? "page" : undefined}>{label}</a>
        ))}
      </nav>
      <main><View /></main>
    </div>
  );
}
