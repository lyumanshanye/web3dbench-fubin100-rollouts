import { expect, test } from "@playwright/test";

test("generates buildings per selected face and inverts selection", async ({ page }) => {
  const errors = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await page.waitForFunction(() => typeof window.log_stat === "function");

  const expected = Array.from({ length: 12 }, (_, index) => index)
    .filter((index) => index % 2 === 0)
    .map((index) => ({
      elementIndex: index,
      height: 1 + ((index * 7) % 5) * 0.5,
      centerX: (index % 4) * 2 + 1,
      centerZ: Math.floor(index / 4) * 2 + 1,
      colorHue: (index * 47) % 360,
    }));

  const initial = await page.evaluate(() => window.log_stat());
  expect(initial.totalFaces).toBe(12);
  expect(initial.selectedCount).toBe(6);
  expect(initial.buildings.map(({ selected, ...building }) => building)).toEqual(expected);
  expect(initial.buildings.every((building) => building.selected)).toBe(true);
  await expect(page.locator('#scene')).toBeVisible();

  await page.getByRole("button", { name: /invert selection/i }).click();
  const inverted = await page.evaluate(() => window.log_stat());
  expect(inverted.selectedCount).toBe(6);
  expect(inverted.buildings.map((building) => building.elementIndex)).toEqual([1, 3, 5, 7, 9, 11]);
  expect(inverted.buildings.every((building) => building.selected)).toBe(true);
  expect(errors).toEqual([]);
});
