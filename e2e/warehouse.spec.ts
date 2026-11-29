import { expect, test } from "@playwright/test";
import { apiContext, cleanupTestPallets, freeLocations, getMap, loadViaApi, newPallet, uniqueId } from "./helpers/api";
import { API_BASE_URL, credentials } from "./helpers/env";
import { fillLoadDialog, loginAs } from "./helpers/ui";

test.describe.configure({ mode: "serial" });
test.beforeEach(cleanupTestPallets);
test.afterAll(cleanupTestPallets);

test.describe("authentication", () => {
  test("anonymous visitors are sent to the login page and bad passwords are rejected", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Username").fill(credentials("technician").username);
    await page.getByLabel("Password").fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid username or password");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("technician stock operations", () => {
  test("loads a pallet through the dialog, inspects it, then unloads it", async ({ page }) => {
    const { ctx } = await apiContext("admin");
    const [destination] = await freeLocations(ctx);
    const before = (await getMap(ctx)).summary;
    const pallet = newPallet(destination);

    await loginAs(page, "technician");
    await expect(page.getByTestId("cell-A1")).toHaveAttribute("data-state", "transfer");
    await expect(page.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "free");

    await page.getByRole("button", { name: "Load", exact: true }).click();
    const dialog = await fillLoadDialog(page, pallet);
    await dialog.getByRole("button", { name: "Load pallet" }).click();

    await expect(page.getByTestId("notice")).toContainText(`Pallet ${pallet.pallet_number} loaded to ${destination}`);
    await expect(page.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "occupied");
    await expect(page.getByTestId("map-summary")).toContainText(`${before.occupied + 1} occupied`);
    const details = page.getByTestId("details");
    await expect(details).toContainText(pallet.barcode);
    await expect(details).toContainText(pallet.item_name);
    await expect(details).toContainText("12");

    await page.getByRole("button", { name: "Unload", exact: true }).click();
    await page.getByRole("button", { name: "Confirm unload" }).click();
    await expect(page.getByTestId("notice")).toContainText(`unloaded from ${destination}`);
    await expect(page.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "free");
    await expect(page.getByTestId("map-summary")).toContainText(`${before.occupied} occupied`);

    // The state really changed on the server, not just in the browser.
    expect((await getMap(ctx)).summary.occupied).toBe(before.occupied);
    await ctx.dispose();
  });

  test("rejects a duplicate pallet number and never offers occupied locations", async ({ page }) => {
    const { ctx } = await apiContext("admin");
    const [first, second] = await freeLocations(ctx);
    const existing = await loadViaApi(ctx, first);

    await loginAs(page, "technician");
    await page.getByRole("button", { name: "Load", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    const options = await dialog.getByLabel("Destination storage location").locator("option").allTextContents();
    expect(options).not.toContain(first);
    expect(options).not.toContain("A1");
    expect(options).toContain(second);

    await fillLoadDialog(page, { ...newPallet(second), pallet_number: existing.pallet_number });
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText(/already in the warehouse/)).toBeVisible();
    await expect(dialog).toBeVisible();

    // Client-side validation: empty required fields and a non-positive quantity never reach the server.
    await dialog.getByLabel("Pallet number").fill("");
    await dialog.getByLabel("Quantity").fill("0");
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Enter the pallet number.")).toBeVisible();
    await expect(dialog.getByText("Enter a whole number of 1 or more.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    expect((await getMap(ctx)).summary.occupied).toBeGreaterThan(0);
    await expect(page.getByTestId(`cell-${second}`)).toHaveAttribute("data-state", "free");
    await ctx.dispose();
  });

  test("the API refuses occupied destinations, the transfer point and invalid quantities", async () => {
    const { ctx } = await apiContext("technician");
    const [destination, other] = await freeLocations(ctx);
    await loadViaApi(ctx, destination);

    const occupied = await ctx.post("/api/warehouse/load/", { data: newPallet(destination) });
    expect(occupied.status()).toBe(409);
    expect((await occupied.json()).errors.destination[0]).toContain("already occupied");

    const transfer = await ctx.post("/api/warehouse/load/", { data: newPallet("A1") });
    expect(transfer.status()).toBe(409);

    const badQuantity = await ctx.post("/api/warehouse/load/", { data: { ...newPallet(other), quantity: -4 } });
    expect(badQuantity.status()).toBe(400);
    await ctx.dispose();
  });
});

test.describe("role restrictions", () => {
  test("auditor is read-only in the UI and blocked by the API", async ({ page }) => {
    const { ctx: admin } = await apiContext("admin");
    const [destination] = await freeLocations(admin);
    const pallet = await loadViaApi(admin, destination);

    await loginAs(page, "auditor");
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Load", exact: true })).toHaveCount(0);
    await page.getByTestId(`cell-${destination}`).click();
    await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
    await expect(page.getByRole("button", { name: "Unload", exact: true })).toHaveCount(0);

    const { ctx: auditor } = await apiContext("auditor");
    expect((await auditor.post("/api/warehouse/load/", { data: newPallet((await freeLocations(admin))[0]) })).status()).toBe(403);
    expect((await auditor.post(`/api/warehouse/locations/${destination}/unload/`, { data: { pallet_id: pallet.id } })).status()).toBe(403);
    expect((await auditor.get("/api/users/")).status()).toBe(403);
    expect((await getMap(admin)).locations.find((l) => l.code === destination)?.occupied).toBe(true);
    await auditor.dispose();
    await admin.dispose();
  });

  test("technician cannot open the dashboard or user administration", async ({ page }) => {
    await loginAs(page, "technician");
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
    await page.goto("/dashboard");
    await expect(page.getByRole("alert")).toContainText("does not permit");
    await page.goto("/users");
    await expect(page.getByRole("alert")).toContainText("does not permit");

    const { ctx } = await apiContext("technician");
    expect((await ctx.get("/api/dashboard/")).status()).toBe(403);
    expect((await ctx.get("/api/users/")).status()).toBe(403);
    await ctx.dispose();
  });
});

test.describe("live updates between sessions", () => {
  test("a load and an unload by a technician reach an auditor's map within five seconds", async ({ browser }) => {
    const { ctx } = await apiContext("admin");
    const [destination] = await freeLocations(ctx);
    const techPage = await (await browser.newContext()).newPage();
    const auditorPage = await (await browser.newContext()).newPage();
    await loginAs(techPage, "technician");
    await loginAs(auditorPage, "auditor");
    await expect(auditorPage.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "free");

    const pallet = newPallet(destination);
    await techPage.getByRole("button", { name: "Load", exact: true }).click();
    const dialog = await fillLoadDialog(techPage, pallet);
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(techPage.getByTestId("notice")).toContainText("loaded to");
    await expect(auditorPage.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "occupied", { timeout: 5000 });

    await techPage.getByRole("button", { name: "Unload", exact: true }).click();
    await techPage.getByRole("button", { name: "Confirm unload" }).click();
    await expect(techPage.getByTestId("notice")).toContainText("unloaded from");
    await expect(auditorPage.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "free", { timeout: 5000 });

    await techPage.context().close();
    await auditorPage.context().close();
    await ctx.dispose();
  });
});

test.describe("auditor dashboard and shuttle", () => {
  test("dashboard shows current counts, a seven-day chart and the pallets in stock", async ({ page }) => {
    const { ctx } = await apiContext("admin");
    const [destination] = await freeLocations(ctx);
    const pallet = await loadViaApi(ctx, destination);
    const summary = (await getMap(ctx)).summary;

    await loginAs(page, "auditor");
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByTestId("stat-occupied")).toHaveText(String(summary.occupied));
    await expect(page.getByTestId("stat-free")).toHaveText(String(summary.free));
    await expect(page.getByTestId("chart-bar")).toHaveCount(7);
    await expect(page.getByTestId("history-table").locator("tbody tr")).toHaveCount(7);
    // Today's bar is the live count.
    const lastBar = page.getByTestId("chart-bar").last();
    await expect(lastBar).toHaveAttribute("data-occupied", String(summary.occupied));
    await expect(lastBar).toHaveAttribute("data-free", String(summary.free));
    const row = page.getByTestId("pallet-table").locator("tr", { hasText: pallet.pallet_number });
    await expect(row).toContainText(destination);
    await expect(row).toContainText(pallet.barcode);
    await expect(page.getByTestId("pallet-table").locator("tbody tr")).toHaveCount(summary.occupied);
    await ctx.dispose();
  });

  test("every role can see the shuttle stored in the database", async ({ browser }) => {
    const { ctx } = await apiContext("admin");
    const shuttle = await (await ctx.get("/api/shuttle/")).json();
    for (const role of ["technician", "auditor", "admin"] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await loginAs(page, role);
      await page.getByRole("link", { name: "Shuttle" }).click();
      await expect(page.getByTestId("shuttle-id")).toHaveText(shuttle.identifier);
      await expect(page.getByTestId("shuttle-status")).toHaveText(shuttle.status_label);
      await expect(page.getByTestId("shuttle-battery")).toHaveText(`${shuttle.battery_percent}%`);
      await context.close();
    }
    await ctx.dispose();
  });
});

test.describe("admin user management", () => {
  test("creates a user, changes the role, resets the password and removes access", async ({ page, request }) => {
    const username = `e2e_${uniqueId().toLowerCase()}`;
    const password = `First-${uniqueId()}-pw`;
    const secondPassword = `Second-${uniqueId()}-pw`;
    const login = (pw: string) => request.post(`${API_BASE_URL}/api/auth/login/`, { data: { username, password: pw } });

    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Users" }).click();
    const createForm = page.getByRole("region", { name: "Create user" });
    await createForm.getByLabel(/^Username/).fill(username);
    await createForm.getByLabel(/^Password/).fill(password);
    await createForm.getByRole("combobox").selectOption("technician");
    await createForm.getByRole("button", { name: "Create user" }).click();
    await expect(page.getByTestId("notice")).toContainText(`User ${username} created`);
    const row = page.getByTestId(`user-row-${username}`);
    await expect(row).toContainText("Active");
    const first = await login(password);
    expect(first.status()).toBe(200);
    expect((await first.json()).user.role).toBe("technician");

    await row.getByLabel(`Role for ${username}`).selectOption("auditor");
    await expect(page.getByTestId("notice")).toContainText("changed to Auditor");
    expect((await (await login(password)).json()).user.role).toBe("auditor");

    await row.getByRole("button", { name: "Set password" }).click();
    await row.getByLabel(`New password for ${username}`).fill(secondPassword);
    await row.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTestId("notice")).toContainText(`Password updated for ${username}`);
    expect((await login(password)).status()).toBe(401);
    expect((await login(secondPassword)).status()).toBe(200);

    await row.getByRole("button", { name: "Remove access" }).click();
    await expect(page.getByTestId("notice")).toContainText(`Access removed for ${username}`);
    await expect(row).toContainText("Access removed");
    expect((await login(secondPassword)).status()).toBe(401);
  });

  test("rejects a weak password and a duplicate username", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Users" }).click();
    const createForm = page.getByRole("region", { name: "Create user" });
    await createForm.getByLabel(/^Username/).fill(credentials("technician").username);
    await createForm.getByLabel(/^Password/).fill("short");
    await createForm.getByRole("button", { name: "Create user" }).click();
    await expect(page.getByText(/between 12 and 128 characters/)).toBeVisible();
    await expect(page.getByText(/already taken/)).toBeVisible();
  });
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test("map and load dialog fit a phone screen and remain usable", async ({ page }) => {
    const { ctx } = await apiContext("admin");
    const [destination] = await freeLocations(ctx);
    await loginAs(page, "technician");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator("[data-testid^=cell-]")).toHaveCount(25);
    const box = await page.getByTestId("cell-E5").boundingBox();
    expect(box && box.width).toBeGreaterThan(40);
    expect(box && box.x + box.width).toBeLessThanOrEqual(375);

    await page.getByTestId(`cell-${destination}`).click();
    await page.getByRole("button", { name: "Load a pallet here" }).click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    await expect(dialog.getByLabel("Destination storage location")).toHaveValue(destination);
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox && dialogBox.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox && dialogBox.x + dialogBox.width).toBeLessThanOrEqual(375);

    const pallet = newPallet(destination);
    await fillLoadDialog(page, pallet);
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(page.getByTestId(`cell-${destination}`)).toHaveAttribute("data-state", "occupied");
    await ctx.dispose();
  });
});
