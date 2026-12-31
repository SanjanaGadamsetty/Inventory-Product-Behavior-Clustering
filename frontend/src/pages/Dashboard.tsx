import { api, getProducts, profiles, Run } from "../api";
import { Page, ProfileTable, Shelf, Status, useLoad } from "../ui";

export default function Dashboard() {
  const { data, error } = useLoad(() => Promise.all([getProducts(), api<Run>("/clustering/run?n_clusters=3", "POST")]));
  if (!data) return <Status error={error} />;
  const rows = profiles(data[0], data[1].cluster_labels);
  return (
    <Page title="How your products behave" note={`${data[0].length.toLocaleString()} products grouped into ${rows.length} clusters by K-Means.`}>
      <Shelf groups={rows} />
      <h2>What makes each cluster different</h2>
      <ProfileTable rows={rows} />
      <p className="hint">Synthetic data. Use these groups for human review, not automatic purchasing.</p>
    </Page>
  );
}
