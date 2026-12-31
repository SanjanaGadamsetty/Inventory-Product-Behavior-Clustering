import { api } from "../api";
import { Page, Status, useLoad } from "../ui";

type Summary = { data: { total_products: number; columns: string[]; missing_values: Record<string, number>; data_types: Record<string, string> } };

export default function DatasetExplorer() {
  const { data, error } = useLoad(() => api<Summary>("/dataset/summary"));
  if (!data) return <Status error={error} />;
  const d = data.data;
  return (
    <Page title="Dataset" note={`${d.total_products.toLocaleString()} rows and ${d.columns.length} columns of synthetic starter data.`}>
      <div className="scroll"><table>
        <thead><tr><th>Column</th><th>Type</th><th>Missing values</th></tr></thead>
        <tbody>{d.columns.map((c) => <tr key={c}><td>{c}</td><td>{d.data_types[c]}</td><td>{d.missing_values[c]}</td></tr>)}</tbody>
      </table></div>
    </Page>
  );
}
