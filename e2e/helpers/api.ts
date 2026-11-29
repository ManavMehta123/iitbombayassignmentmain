import { APIRequestContext, expect, request } from "@playwright/test";
import { API_BASE_URL, credentials, RoleName } from "./env";

export interface MapLocation {
  code: string;
  is_transfer_point: boolean;
  occupied: boolean;
  pallet: { id: number; pallet_number: string } | null;
}
export interface MapState {
  summary: { total_storage: number; occupied: number; free: number };
  locations: MapLocation[];
}

export async function apiContext(role: RoleName): Promise<{ ctx: APIRequestContext; token: string }> {
  const anonymous = await request.newContext({ baseURL: API_BASE_URL });
  const response = await anonymous.post("/api/auth/login/", { data: credentials(role) });
  expect(response.status(), `API login as ${role}`).toBe(200);
  const { token } = await response.json();
  await anonymous.dispose();
  const ctx = await request.newContext({ baseURL: API_BASE_URL, extraHTTPHeaders: { Authorization: `Token ${token}` } });
  return { ctx, token };
}

export async function getMap(ctx: APIRequestContext): Promise<MapState> {
  const response = await ctx.get("/api/warehouse/");
  expect(response.ok()).toBeTruthy();
  return response.json();
}

/** Free storage locations, last first, so tests stay away from the locations seed data tends to use. */
export async function freeLocations(ctx: APIRequestContext): Promise<string[]> {
  const map = await getMap(ctx);
  return map.locations.filter((l) => !l.is_transfer_point && !l.occupied).map((l) => l.code).reverse();
}

let counter = 0;
export function uniqueId(): string {
  counter += 1;
  return `${Date.now().toString(36)}${counter}${Math.floor(Math.random() * 1000)}`.toUpperCase();
}

export function newPallet(destination: string) {
  const id = uniqueId();
  return {
    pallet_number: `E2E-${id}`,
    barcode: `E2E${id}`,
    item_name: "E2E test item",
    quantity: 12,
    destination,
  };
}

export async function loadViaApi(ctx: APIRequestContext, destination: string) {
  const pallet = newPallet(destination);
  const response = await ctx.post("/api/warehouse/load/", { data: pallet });
  expect(response.status(), await response.text()).toBe(201);
  return { ...pallet, id: (await response.json()).pallet.id as number };
}

/** Removes every pallet created by these tests, so the suite can be re-run on the same database. */
export async function cleanupTestPallets() {
  const { ctx } = await apiContext("admin");
  const map = await getMap(ctx);
  for (const location of map.locations) {
    if (location.pallet?.pallet_number.startsWith("E2E-")) {
      await ctx.post(`/api/warehouse/locations/${location.code}/unload/`, { data: { pallet_id: location.pallet.id } });
    }
  }
  await ctx.dispose();
}
