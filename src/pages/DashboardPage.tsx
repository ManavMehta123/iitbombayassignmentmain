import { api } from "../api";
import OccupancyChart from "../components/OccupancyChart";
import { PAGE_POLL_MS } from "../config";
import { formatDateTime, formatDay } from "../format";
import type { Dashboard } from "../types";
import { usePolling } from "../usePolling";

export default function DashboardPage() {
  const { data, error } = usePolling<Dashboard>((signal) => api<Dashboard>("/api/dashboard/", { signal }), PAGE_POLL_MS);
  return (
    <>
      <div className="page-head"><h1>Auditor dashboard</h1></div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {!data && !error && <p className="center-note">Loading…</p>}
      {data && (
        <>
          <section className="stats" aria-label="Current statistics">
            <div className="stat"><span className="stat-label">Occupied</span><span className="stat-value" data-testid="stat-occupied">{data.summary.occupied}</span></div>
            <div className="stat"><span className="stat-label">Free</span><span className="stat-value" data-testid="stat-free">{data.summary.free}</span></div>
            <div className="stat"><span className="stat-label">Occupancy</span><span className="stat-value">{data.summary.occupancy_percent}%</span></div>
            <div className="stat"><span className="stat-label">Units in stock</span><span className="stat-value">{data.summary.total_units}</span></div>
          </section>

          <section className="panel" aria-labelledby="history-title">
            <h2 id="history-title">Occupancy over the past 7 days</h2>
            <p className="hint">
              Each bar is the number of occupied and free storage locations (out of {data.summary.total_storage}) at the
              end of that day. The last bar is today, so it shows the live count.
            </p>
            <OccupancyChart history={data.history} total={data.summary.total_storage} />
            <div className="table-scroll">
              <table className="table" data-testid="history-table">
                <caption className="sr-only">Daily occupancy values</caption>
                <thead><tr><th>Day</th><th>Occupied</th><th>Free</th></tr></thead>
                <tbody>
                  {data.history.map((p) => (
                    <tr key={p.date}><td>{formatDay(p.date)}</td><td>{p.occupied}</td><td>{p.free}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel" aria-labelledby="pallets-title">
            <h2 id="pallets-title">Pallets in the warehouse</h2>
            <div className="table-scroll">
              <table className="table" data-testid="pallet-table">
                <thead>
                  <tr><th>Location</th><th>Pallet</th><th>Barcode</th><th>Item</th><th>Qty</th><th>Loaded</th><th>By</th></tr>
                </thead>
                <tbody>
                  {data.pallets.length === 0 && <tr><td colSpan={7}>The warehouse is empty.</td></tr>}
                  {data.pallets.map((p) => (
                    <tr key={p.id}>
                      <td>{p.location}</td><td>{p.pallet_number}</td><td>{p.barcode}</td><td>{p.item_name}</td>
                      <td>{p.quantity}</td><td>{formatDateTime(p.loaded_at)}</td><td>{p.loaded_by ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel" aria-labelledby="activity-title">
            <h2 id="activity-title">Recent activity</h2>
            <ul className="activity">
              {data.recent_activity.map((e, i) => (
                <li key={`${e.type}-${e.pallet_number}-${e.at}-${i}`}>
                  <span className={`tag tag-${e.type}`}>{e.type === "load" ? "Loaded" : "Unloaded"}</span>{" "}
                  pallet {e.pallet_number} {e.type === "load" ? "to" : "from"} {e.location}
                  <span className="muted"> · {formatDateTime(e.at)}{e.user ? ` · ${e.user}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
