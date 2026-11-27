import { chromium } from "playwright-core";

const browser = await chromium.launch({ headless: true, args: ["--no-proxy-server"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(process.env.APP_URL || "http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForFunction(() => typeof window.log_stat === "function");
await page.waitForTimeout(400);
await page.screenshot({ path: "screenshot.png" });
console.log(JSON.stringify({ stats: await page.evaluate(() => window.log_stat()), errors }, null, 2));
await browser.close();
