import { useMemo, useState } from "react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { MAP_POLL_MS } from "../config";
import LoadDialog from "../components/LoadDialog";
import LocationDetails from "../components/LocationDetails";
import WarehouseMap, { MapLegend } from "../components/WarehouseMap";
import type { Pallet, WarehouseLocation, WarehouseState } from "../types";
import { usePolling } from "../usePolling";

interface Notice {
  kind: "success" | "error";
  text: string;
}

export default function MapPage() {
  const { user } = useAuth();
  const canOperate = user?.role === "technician" || user?.role === "admin";
  const { data, error, refresh, applyData } = usePolling<WarehouseState>(
    (signal) => api<WarehouseState>("/api/warehouse/", { signal }),
    MAP_POLL_MS,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [presetDestination, setPresetDestination] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const freeCodes = useMemo(
    () => (data ? data.locations.filter((l) => !l.is_transfer_point && !l.occupied).map((l) => l.code) : []),
    [data],
  );
  const selectedLocation = data?.locations.find((l) => l.code === selected) ?? null;

  function openLoad(destination: string | null) {
    setPresetDestination(destination);
    setNotice(null);
    setLoadOpen(true);
  }

  function onLoaded(result: { pallet: Pallet; warehouse: WarehouseState }) {
    applyData(result.warehouse);
    setSelected(result.pallet.location);
    setLoadOpen(false);
    setNotice({
      kind: "success",
      text: `Pallet ${result.pallet.pallet_number} loaded to ${result.pallet.location}.`,
    });
  }

  async function onUnload(location: WarehouseLocation) {
    if (!location.pallet) return;
    setBusy(true);
    try {
      const result = await api<{ pallet: Pallet; warehouse: WarehouseState }>(
        `/api/warehouse/locations/${location.code}/unload/`,
        { method: "POST", body: { pallet_id: location.pallet.id } },
      );
      applyData(result.warehouse);
      setNotice({
        kind: "success",
        text: `Pallet ${result.pallet.pallet_number} unloaded from ${location.code} and returned to A1.`,
      });
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof ApiError ? e.message : "Unload failed." });
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Warehouse map</h1>
        {canOperate && (
          <button type="button" className="btn btn-primary" onClick={() => openLoad(selectedLocation && !selectedLocation.occupied && !selectedLocation.is_transfer_point ? selectedLocation.code : null)}>
            Load
          </button>
        )}
      </div>

      {notice && (
        <p className={`notice notice-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"} data-testid="notice">
          {notice.text}
        </p>
      )}
      {error && <p className="notice notice-error" role="alert">{error} Retrying…</p>}
      {!data && !error && <p className="center-note">Loading map…</p>}

      {data && (
        <>
          <p className="summary-line" data-testid="map-summary">
            <strong>{data.summary.occupied}</strong> occupied · <strong>{data.summary.free}</strong> free of{" "}
            {data.summary.total_storage} storage locations
          </p>
          <div className="map-layout">
            <div>
              <WarehouseMap locations={data.locations} selected={selected} onSelect={setSelected} />
              <MapLegend />
            </div>
            <div>
              {selectedLocation ? (
                <LocationDetails
                  location={selectedLocation}
                  canOperate={canOperate}
                  busy={busy}
                  onLoadHere={openLoad}
                  onUnload={onUnload}
                />
              ) : (
                <section className="panel" data-testid="details">
                  <h2>Location details</h2>
                  <p>Select a location on the map to see its status and pallet details.</p>
                </section>
              )}
            </div>
          </div>
        </>
      )}

      <LoadDialog
        open={loadOpen}
        freeCodes={freeCodes}
        initialDestination={presetDestination}
        onClose={() => setLoadOpen(false)}
        onLoaded={onLoaded}
        onConflict={() => void refresh()}
      />
    </>
  );
}
