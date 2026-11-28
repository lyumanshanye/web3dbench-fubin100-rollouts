const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/opt/web3dbench/browsers/chromium-1252/chrome-linux64/chrome",
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("http://localhost:3000/");
  await page.waitForTimeout(600);

  const initial = await page.evaluate(() => window.log_stat());
  if (initial.setCount !== 4) throw new Error("setCount should be 4");
  if (initial.activeSetId !== "set0") throw new Error("active set should be set0");
  if (initial.memberCounts.set0 !== 0) throw new Error("initial memberships should be empty");
  if (Object.values(initial.colorOf).some((color) => color !== "888888")) {
    throw new Error("all bodies should initially be gray");
  }

  await page.locator('#body-list').getByTitle('Body 0', { exact: true }).click();
  await page.locator('#body-list').getByTitle('Body 1', { exact: true }).click();
  let stat = await page.evaluate(() => window.log_stat());
  if (stat.colorOf[0] !== "888888") throw new Error("members without override should render gray");
  await page.locator('#override-color').check();
  await page.locator('[aria-label="Color 1: #ff8800"]').click();
  stat = await page.evaluate(() => window.log_stat());
  if (stat.memberCounts.set0 !== 2) throw new Error("set0 should have 2 members");
  if (stat.colorOf[0] !== "ff8800" || stat.colorOf[1] !== "ff8800") {
    throw new Error("members should use the selected palette color");
  }

  await page.locator('#set-tabs button').nth(1).click();
  await page.locator('#body-list').getByTitle('Body 0', { exact: true }).click();
  stat = await page.evaluate(() => window.log_stat());
  if (stat.memberCounts.set0 !== 1 || stat.memberCounts.set1 !== 1) {
    throw new Error("reassigning body 0 to set1 should remove it from set0");
  }
  if (stat.colorOf[0] !== "888888") throw new Error("set1 without override should be gray");

  await page.locator('#set-tabs button').nth(0).click();
  const saved = await page.evaluate(() => window.saveSets());
  const stored = await page.evaluate(() => localStorage.getItem("bulletRigidSets"));
  if (saved !== stored) throw new Error("saveSets should return stored JSON");
  const parsed = JSON.parse(saved);
  if (parsed.length !== 4 || "usedBy" in parsed[0]) throw new Error("saved shape is invalid");

  await page.evaluate(() => localStorage.setItem("bulletRigidSets", "{bad"));
  if (await page.evaluate(() => window.loadSets()) !== 0) throw new Error("invalid JSON should return 0");

  await page.evaluate(() => {
    localStorage.setItem("bulletRigidSets", JSON.stringify([
      { id: "set2", name: "Persisted", overrideDefaultComponentColor: true, componentColor: 5, dagSetMembers: [7, 8] },
    ]));
  });
  if (await page.evaluate(() => window.loadSets()) !== 4) throw new Error("loadSets should return 4");
  stat = await page.evaluate(() => window.log_stat());
  if (stat.memberCounts.set2 !== 2 || stat.memberCounts.set0 !== 0) throw new Error("loaded memberships invalid");
  if (stat.colorOf[7] !== "0000ff" || stat.colorOf[8] !== "0000ff") throw new Error("loaded colors invalid");

  await page.locator('#set-tabs button').nth(2).click();
  await page.locator('[aria-label="Color 3: #00cc00"]').click();
  stat = await page.evaluate(() => window.log_stat());
  if (stat.colorOf[7] !== "00cc00") throw new Error("palette change should recolor members");

  await page.reload();
  await page.waitForTimeout(500);
  stat = await page.evaluate(() => window.log_stat());
  if (stat.memberCounts.set2 !== 2) throw new Error("page load should restore persisted sets");

  await page.locator("#reset").click();
  stat = await page.evaluate(() => window.log_stat());
  const afterReset = await page.evaluate(() => localStorage.getItem("bulletRigidSets"));
  if (afterReset !== null) throw new Error("reset should clear localStorage");
  if (Object.values(stat.memberCounts).some(Boolean)) throw new Error("reset should clear memberships");

  await page.screenshot({ path: "test/screenshot.png" });
  if (errors.length) throw new Error(`browser errors: ${errors.join(" | ")}`);
  const finalStat = await page.evaluate(() => window.log_stat());
  const finalSets = await page.evaluate(() => window.saveSets());
  if (JSON.parse(finalSets).some((set) => set.overrideDefaultComponentColor || set.componentColor !== 0 || set.dagSetMembers.length)) {
    throw new Error("reset did not clear saved set fields");
  }
  console.log("SMOKE_OK", JSON.stringify(finalStat));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
