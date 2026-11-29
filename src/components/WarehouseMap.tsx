import type { WarehouseLocation } from "../types";

interface Props {
  locations: WarehouseLocation[];
  selected: string | null;
  onSelect: (code: string) => void;
}

const COLUMNS = ["A", "B", "C", "D", "E"];
const ROWS = [1, 2, 3, 4, 5];

function cellState(loc: WarehouseLocation): "transfer" | "occupied" | "free" {
  if (loc.is_transfer_point) return "transfer";
  return loc.occupied ? "occupied" : "free";
}

const STATE_TEXT = { transfer: "Transfer point", occupied: "Occupied", free: "Free" } as const;

export default function WarehouseMap({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]));
  return (
    <div className="map" role="group" aria-label="Warehouse floor, 5 by 5 grid">
      <div className="map-corner" aria-hidden="true" />
      {COLUMNS.map((c) => (
        <div key={c} className="map-axis" aria-hidden="true">{c}</div>
      ))}
      {ROWS.map((row) => (
        <div key={`row-${row}`} className="map-row">
          <div className="map-axis" aria-hidden="true">{row}</div>
          {COLUMNS.map((col) => {
            const loc = byCode.get(`${col}${row}`);
            if (!loc) return <div key={`${col}${row}`} className="cell cell-missing" />;
            const state = cellState(loc);
            return (
              <button
                key={loc.code}
                type="button"
                className={`cell cell-${state}${selected === loc.code ? " is-selected" : ""}`}
                data-testid={`cell-${loc.code}`}
                data-state={state}
                aria-pressed={selected === loc.code}
                aria-label={`${loc.code}, ${STATE_TEXT[state]}${loc.pallet ? `, pallet ${loc.pallet.pallet_number}` : ""}`}
                onClick={() => onSelect(loc.code)}
              >
                <span className="cell-code">{loc.code}</span>
                <span className="cell-state">{STATE_TEXT[state]}</span>
                {loc.pallet && <span className="cell-pallet">{loc.pallet.pallet_number}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function MapLegend() {
  return (
    <ul className="legend" aria-label="Legend">
      <li><span className="swatch swatch-free" aria-hidden="true" /> Free storage location</li>
      <li><span className="swatch swatch-occupied" aria-hidden="true" /> Occupied storage location</li>
      <li><span className="swatch swatch-transfer" aria-hidden="true" /> A1 transfer point (no stock held)</li>
    </ul>
  );
}
