import { api } from "../api";
import { Page, Status, useLoad } from "../ui";

type Eval = { n_clusters: number; evaluation_scores: Record<string, number | null> };
const algos = [["kmeans", "K-Means"], ["agglomerative", "Agglomerative"], ["dbscan", "DBSCAN"]];

export default function ModelLab() {
  const { data, error } = useLoad(() => Promise.all(algos.map(([a]) => api<Eval>(`/evaluation/run?algorithm=${a}`))));
  return (
    <Page title="Model lab" note="The three methods scored on the same scaled data, with default settings.">
      {!data ? <Status error={error} /> : (
        <div className="scroll"><table>
          <thead><tr><th>Method</th><th>Clusters</th><th>Silhouette (higher is better)</th><th>Davies-Bouldin (lower is better)</th><th>Calinski-Harabasz (higher is better)</th></tr></thead>
          <tbody>{data.map((r, i) => (
            <tr key={i}><td>{algos[i][1]}</td><td>{r.n_clusters}</td>
              {["silhouette_score", "davies_bouldin_score", "calinski_harabasz_score"].map((k) => <td key={k}>{r.evaluation_scores[k] ?? "Not available"}</td>)}
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="hint">DBSCAN scores leave out noise points, so compare them with care.</p>
    </Page>
  );
}
