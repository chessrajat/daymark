import { chromium } from "playwright";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";

const base = process.env.TEST_BASE_URL;
assert.ok(base && process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
page.setDefaultTimeout(6500);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const api = base + "/api/habits";
const prefix = "QA " + Date.now();
const created = [];
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const snap = async (name) =>
  page.screenshot({
    path: join(tmpdir(), "daymark-" + name + ".png"),
    fullPage: true,
    animations: "disabled",
  });
const list = async () => (await page.request.get(api)).json();
const ready = async () => page.getByRole("dialog").waitFor({ state: "hidden" });
const entries = (name) =>
  page.getByRole("button", { name: new RegExp("^" + name + ", ") });
const view = async (width) => {
  await page.setViewportSize({ width, height: 820 });
  await page.waitForFunction(
    () => document.documentElement.scrollWidth <= innerWidth,
  );
};
try {
  const auth = await page.request.post(base + "/api/auth/login", {
    data: {
      username: process.env.AUTH_USERNAME,
      password: process.env.AUTH_PASSWORD,
    },
  });
  assert.equal(auth.status(), 200);
  await page.goto(base + "/habits");
  await button("New habit").waitFor();
  await page.locator(".hb-summary").waitFor();
  await snap("start");
  for (const measured of [false, true]) {
    const name = prefix + (measured ? " water" : " walk");
    await click("New habit");
    await page.getByLabel("Habit name").fill(name);
    if (measured) {
      await click("Water");
      await click("Amount");
      await page.getByLabel("Daily goal").fill("2.5");
      await page.getByLabel("Unit", { exact: true }).fill("litres");
    }
    await click("Create habit");
    await ready();
    const habit = (await list()).find((h) => h.name === name);
    assert.ok(habit);
    created.push(habit.id);
    await entries(name).last().click();
    if (measured) {
      await click("Increase");
      await click("Decrease");
      await page.getByLabel("Amount", { exact: true }).fill("2.5");
      await click("Save amount");
    } else await click("Yes");
    await ready();
    await entries(name).nth(5).click();
    if (measured) {
      await click("Increase");
      await click("Save amount");
    } else await click("No");
    await ready();
    assert.equal(
      Object.keys((await list()).find((h) => h.id === habit.id).entries).length,
      2,
    );
  }
  await page.reload();
  await button("Edit " + prefix + " walk").waitFor();
  await snap("desktop");
  await entries(prefix + " walk").nth(5).click();
  assert.equal(await button("No").getAttribute("aria-pressed"), "true");
  await snap("saved-no");
  await click("Close dialog");
  await ready();
  await click("Previous period");
  await click("Today");
  await click("Choose dates");
  await click("Previous month");
  await click("Next month");
  await click("Today");
  await ready();
  for (const width of [768, 320, 390]) {
    await view(width);
    await snap("tracker" + width);
  }
  await click("New habit");
  await click("Amount");
  await snap("create");
  await click("Close dialog");
  await click("Choose dates");
  await snap("calendar");
  await page.locator(".hb-calendar button:enabled").first().click();
  await ready();
  if (await button("Today").isVisible()) await click("Today");
  await entries(prefix + " water")
    .last()
    .click();
  await snap("amount");
  await click("Clear entry");
  await ready();
  await click("Edit " + prefix + " walk");
  await page.getByLabel("Habit name").fill(prefix + " stroll");
  await click("Save changes");
  await ready();
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await page.getByLabel("Date range").click();
  await click("7 days");
  await page.getByLabel("Filter by habit").click();
  await snap("picker");
  await click(prefix + " stroll");
  await snap("analytics");
  await page.getByLabel("Date range").click();
  await click("90 days");
  await view(320);
  const bars = page.locator(".hb-bars button");
  assert.equal(await bars.count(), 6);
  await bars.first().click();
  assert.equal(await bars.first().getAttribute("aria-pressed"), "true");
  await snap("intervals");
  await view(1280);
  await snap("wide");
  await page.getByRole("link", { name: "Tracker", exact: true }).click();
  await click("Edit " + prefix + " stroll");
  await click("Delete habit");
  await click("Delete permanently");
  await ready();
  assert.ok(!(await list()).some((h) => h.id === created[0]));
  assert.deepEqual(errors, []);
  console.log("Habits browser checks passed", tmpdir());
} catch (e) {
  await snap("error");
  console.log(tmpdir(), errors);
  throw e;
} finally {
  const all = await list().catch(() => []);
  for (const h of all)
    if (h.name.startsWith(prefix + " "))
      await page.request.post(api, { data: { action: "delete", id: h.id } });
  await browser.close();
}
