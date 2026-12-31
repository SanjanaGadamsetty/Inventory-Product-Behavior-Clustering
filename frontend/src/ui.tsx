import { DependencyList, ReactNode, useEffect, useState } from "react";
import { color, FEATURES, name, profiles } from "./api";

export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList = []) {
  const [state, set] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    let live = true;
    set({});
    fn().then((data) => live && set({ data })).catch((e: Error) => live && set({ error: e.message }));
    return () => { live = false; };
  }, deps);
  return state;
}

export const Status = ({ error }: { error?: string }) =>
  error ? <p className="error" role="alert">{error}</p> : <p className="loading" role="status">Loading inventory information…</p>;

export const Page = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <>
    <header><h1>{title}</h1><p>{note}</p></header>
    {children}
  </>
);

/* Signature element: one shelf split in proportion to cluster sizes */
export function Shelf({ groups }: { groups: { id: number; size: number }[] }) {
  return (
    <div className="shelf">
      {groups.map((g) => (
        <div key={g.id} style={{ flexGrow: g.size, background: color(g.id) }}>
          <b>{g.size}</b><span>{name(g.id)}</span>
        </div>
      ))}
    </div>
  );
}

export const ProfileTable = ({ rows }: { rows: ReturnType<typeof profiles> }) => (
  <div className="scroll"><table>
    <thead><tr><th>Behaviour Group</th><th>Products</th>{FEATURES.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
    <tbody>{rows.map((r) => (
      <tr key={r.id}>
        <td><i style={{ background: color(r.id) }} />{name(r.id)}</td><td>{r.size}</td>
        {r.avg.map((v, i) => <td key={i}>{v.toFixed(2)}</td>)}
      </tr>
    ))}</tbody>
  </table></div>
);
