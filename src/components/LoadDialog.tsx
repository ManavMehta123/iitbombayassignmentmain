import { FormEvent, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import type { Pallet, WarehouseState } from "../types";

interface Props {
  open: boolean;
  freeCodes: string[];
  initialDestination: string | null;
  onClose: () => void;
  onLoaded: (result: { pallet: Pallet; warehouse: WarehouseState }) => void;
  onConflict: () => void;
}

const EMPTY = { pallet_number: "", barcode: "", item_name: "", quantity: "", destination: "" };
type FormState = typeof EMPTY;
type Errors = Partial<Record<keyof FormState | "form", string>>;

export default function LoadDialog({ open, freeCodes, initialDestination, onClose, onLoaded, onConflict }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const preset = initialDestination && freeCodes.includes(initialDestination) ? initialDestination : freeCodes[0] ?? "";
      setForm({ ...EMPTY, destination: preset });
      setErrors({});
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
    // freeCodes intentionally not a dependency: the form must not reset while it is being filled in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDestination]);

  // If the chosen destination is taken by someone else while the dialog is open, move to a free one.
  useEffect(() => {
    if (open && form.destination && !freeCodes.includes(form.destination)) {
      setForm((f) => ({ ...f, destination: "" }));
    }
  }, [open, freeCodes, form.destination]);

  const set = (key: keyof FormState) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (!form.pallet_number.trim()) next.pallet_number = "Enter the pallet number.";
    if (!form.barcode.trim()) next.barcode = "Enter the barcode.";
    if (!form.item_name.trim()) next.item_name = "Enter the item or product name.";
    if (!/^\d+$/.test(form.quantity.trim()) || Number(form.quantity) < 1) next.quantity = "Enter a whole number of 1 or more.";
    if (!form.destination) next.destination = "Choose a free destination location.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const result = await api<{ pallet: Pallet; warehouse: WarehouseState }>("/api/warehouse/load/", {
        method: "POST",
        body: {
          pallet_number: form.pallet_number.trim(),
          barcode: form.barcode.trim(),
          item_name: form.item_name.trim(),
          quantity: Number(form.quantity),
          destination: form.destination,
        },
      });
      onLoaded(result);
    } catch (e) {
      if (e instanceof ApiError) {
        const mapped: Errors = { form: e.message };
        for (const [field, messages] of Object.entries(e.errors)) {
          mapped[field as keyof Errors] = messages.join(" ");
        }
        setErrors(mapped);
        if (e.status === 409) onConflict();
      } else {
        setErrors({ form: "Unexpected error. Please try again." });
      }
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof FormState, label: string, extra: Record<string, unknown> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input
        value={form[key]}
        onChange={set(key)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `err-${key}` : undefined}
        {...extra}
      />
      {errors[key] && <span className="field-error" id={`err-${key}`}>{errors[key]}</span>}
    </label>
  );

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="load-title" onClose={onClose} onCancel={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <h2 id="load-title">Load pallet</h2>
        <p className="hint">The pallet is palletized at A1 and moved by the shuttle to the destination.</p>
        {errors.form && <p className="notice notice-error" role="alert">{errors.form}</p>}
        {field("pallet_number", "Pallet number", { maxLength: 32, autoComplete: "off" })}
        {field("barcode", "Barcode", { maxLength: 64, autoComplete: "off" })}
        {field("item_name", "Item / product name", { maxLength: 120, autoComplete: "off" })}
        {field("quantity", "Quantity", { inputMode: "numeric", autoComplete: "off" })}
        <label className="field">
          <span>Destination storage location</span>
          <select
            value={form.destination}
            onChange={set("destination")}
            disabled={freeCodes.length === 0}
            aria-invalid={errors.destination ? true : undefined}
            aria-describedby={errors.destination ? "err-destination" : undefined}
          >
            {freeCodes.length === 0 && <option value="">No free location</option>}
            {freeCodes.length > 0 && <option value="">Select…</option>}
            {freeCodes.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
          {errors.destination && <span className="field-error" id="err-destination">{errors.destination}</span>}
        </label>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy || freeCodes.length === 0}>
            {busy ? "Loading…" : "Load pallet"}
          </button>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
