import { api, download, FEATURES } from "../api";
import { Page, ProfileTable, Status, useLoad } from "../ui";

type Report = { cluster_profiles: Record<string, Record<string, number>> };

export default function Reports() {
  const { data, error } = useLoad(() => api<Report>("/reports/cluster-profiles"));
  if (!data) return <Status error={error} />;
  // the report endpoint returns averages only, so sizes are left to the dashboard
  const rows = Object.entries(data.cluster_profiles).map(([id, p]) => ({ id: +id, size: NaN, avg: FEATURES.map(([k]) => p[k]) }));
  return (
    <Page title="Reports" note="Average behaviour per K-Means cluster, ready to share.">
      <div className="no-size"><ProfileTable rows={rows} /></div>
      <button className="primary" onClick={() => download("cluster_profiles.csv", [["cluster", ...FEATURES.map((f) => f[0])], ...rows.map((r) => [r.id + 1, ...r.avg])])}>Download report (CSV)</button>
      <p className="hint">Stock and lead-time values are synthetic. Clusters never create purchase orders.</p>
    </Page>
  );
}
