import { expect, Page } from "@playwright/test";
import { credentials, RoleName } from "./env";

export async function loginAs(page: Page, role: RoleName) {
  const { username, password } = credentials(role);
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-user")).toContainText(username);
  await expect(page.getByTestId("map-summary")).toBeVisible();
}

export async function fillLoadDialog(
  page: Page,
  pallet: { pallet_number: string; barcode: string; item_name: string; quantity: number; destination: string },
) {
  const dialog = page.getByRole("dialog", { name: "Load pallet" });
  await dialog.getByLabel("Pallet number").fill(pallet.pallet_number);
  await dialog.getByLabel("Barcode").fill(pallet.barcode);
  await dialog.getByLabel("Item / product name").fill(pallet.item_name);
  await dialog.getByLabel("Quantity").fill(String(pallet.quantity));
  await dialog.getByLabel("Destination storage location").selectOption(pallet.destination);
  return dialog;
}
