export type Role = "admin" | "auditor" | "technician";

export interface User {
  id: number;
  username: string;
  role: Role | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
  status: "in_stock" | "unloaded";
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface WarehouseLocation {
  code: string;
  column: string;
  row: number;
  is_transfer_point: boolean;
  occupied: boolean;
  pallet: Pallet | null;
}

export interface WarehouseState {
  server_time: string;
  summary: { total_storage: number; occupied: number; free: number };
  locations: WarehouseLocation[];
}

export interface Shuttle {
  identifier: string;
  status: string;
  status_label: string;
  battery_percent: number;
}

export interface HistoryPoint {
  date: string;
  occupied: number;
  free: number;
}

export interface ActivityEvent {
  type: "load" | "unload";
  at: string;
  pallet_number: string;
  location: string;
  user: string | null;
}

export interface Dashboard {
  generated_at: string;
  summary: {
    total_storage: number;
    occupied: number;
    free: number;
    occupancy_percent: number;
    total_units: number;
  };
  history: HistoryPoint[];
  pallets: Pallet[];
  recent_activity: ActivityEvent[];
}

export interface ManagedUser {
  id: number;
  username: string;
  role: Role | null;
  is_active: boolean;
  date_joined: string;
}
