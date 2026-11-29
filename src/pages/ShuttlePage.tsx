import { api } from "../api";
import { PAGE_POLL_MS } from "../config";
import type { Shuttle } from "../types";
import { usePolling } from "../usePolling";

export default function ShuttlePage() {
  const { data, error } = usePolling<Shuttle>((signal) => api<Shuttle>("/api/shuttle/", { signal }), PAGE_POLL_MS);
  return (
    <>
      <div className="page-head"><h1>Shuttle status</h1></div>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {!data && !error && <p className="center-note">Loading…</p>}
      {data && (
        <section className="panel shuttle" aria-label="Shuttle">
          <dl className="details">
            <dt>Identifier</dt><dd data-testid="shuttle-id">{data.identifier}</dd>
            <dt>Status</dt><dd data-testid="shuttle-status">{data.status_label}</dd>
            <dt>Battery</dt>
            <dd>
              <div className="battery" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.battery_percent} aria-label="Battery level">
                <div className="battery-fill" style={{ width: `${data.battery_percent}%` }} />
              </div>
              <span data-testid="shuttle-battery">{data.battery_percent}%</span>
            </dd>
          </dl>
        </section>
      )}
    </>
  );
}
