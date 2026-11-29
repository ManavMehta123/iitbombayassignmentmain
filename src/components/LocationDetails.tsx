import { useEffect, useState } from "react";
import { formatDateTime } from "../format";
import type { WarehouseLocation } from "../types";

interface Props {
  location: WarehouseLocation;
  canOperate: boolean;
  busy: boolean;
  onLoadHere: (code: string) => void;
  onUnload: (location: WarehouseLocation) => void;
}

export default function LocationDetails({ location, canOperate, busy, onLoadHere, onUnload }: Props) {
  const [confirming, setConfirming] = useState(false);
  const palletId = location.pallet?.id;
  // A different pallet (or none) at this location cancels any pending confirmation.
  useEffect(() => setConfirming(false), [palletId, location.code]);

  if (location.is_transfer_point) {
    return (
      <section className="panel" aria-label="Location details" data-testid="details">
        <h2>A1 · Transfer point</h2>
        <p>Pallets enter and leave the warehouse here. A1 never holds stock.</p>
      </section>
    );
  }

  if (!location.pallet) {
    return (
      <section className="panel" aria-label="Location details" data-testid="details">
        <h2>{location.code} · Free</h2>
        <p>This storage location is empty.</p>
        {canOperate && (
          <button type="button" className="btn btn-primary" onClick={() => onLoadHere(location.code)}>
            Load a pallet here
          </button>
        )}
      </section>
    );
  }

  const p = location.pallet;
  return (
    <section className="panel" aria-label="Location details" data-testid="details">
      <h2>{location.code} · Occupied</h2>
      <dl className="details">
        <dt>Pallet number</dt><dd data-testid="detail-pallet-number">{p.pallet_number}</dd>
        <dt>Barcode</dt><dd>{p.barcode}</dd>
        <dt>Item</dt><dd>{p.item_name}</dd>
        <dt>Quantity</dt><dd>{p.quantity}</dd>
        <dt>Loaded</dt><dd>{formatDateTime(p.loaded_at)}{p.loaded_by ? ` by ${p.loaded_by}` : ""}</dd>
      </dl>
      {canOperate &&
        (confirming ? (
          <div className="confirm" role="group" aria-label="Confirm unload">
            <p>
              Unload pallet <strong>{p.pallet_number}</strong> from {location.code}? It returns to A1 and leaves
              warehouse stock.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => onUnload(location)}>
                Confirm unload
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
            Unload
          </button>
        ))}
    </section>
  );
}
