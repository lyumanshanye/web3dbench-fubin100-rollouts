import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/opt/web3dbench/browsers/chromium-1252/chrome-linux64/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const messages = [];
page.on('console', (msg) => messages.push(msg.text()));
page.on('pageerror', (err) => { throw err; });
await page.goto('http://localhost:4173/');
await page.waitForFunction(() => window.__appReady === true);

const eps = 1e-5;
const near = (a, b) => Math.abs(a - b) < eps || (Math.abs(a) < 1e-6 && Math.abs(b) < 1e-6);
const expectBounds = (stats, mesh, expected) => {
  for (const [key, values] of Object.entries(expected)) {
    const actual = stats[`${mesh}${key === 'min' ? 'Min' : 'Max'}`];
    if (!actual.every((v, i) => near(v, values[i]))) {
      throw new Error(`${mesh}${key} expected ${values}, got ${actual}`);
    }
  }
};
const readStats = () => page.evaluate(() => JSON.parse(window.log_stat()));

const initial = await readStats();
expectBounds(initial, 'base', { min: [-0.48, 0, 0], max: [0, 0.34, 1.97] });
expectBounds(initial, 'plate', { min: [0, -0.985, 0], max: [0.48, 0.985, 1.97] });
if (!near(initial.plateOffsetX, 0)) throw new Error('default offset must be 0');
if (initial.plateMin[0] < initial.baseMax[0] - eps) throw new Error('default solids intersect in X');

const offset = await page.evaluate(() => { window.setOffsetX(0.5); return JSON.parse(window.log_stat()); });
expectBounds(offset, 'plate', { min: [0.5, -0.985, 0], max: [0.98, 0.985, 1.97] });
if (!near(offset.plateOffsetX, 0.5)) throw new Error('setOffsetX did not update state');

await page.click('#reset');
const reset = await readStats();
if (!near(reset.plateOffsetX, 0)) throw new Error('Reset did not restore slider');
if (!near(reset.plateMin[0], 0)) throw new Error('Reset did not restore plate position');

await page.mouse.click(590, 400);
await page.waitForTimeout(100);
await page.mouse.click(1100, 720);
await page.waitForTimeout(100);
if (messages.includes('base') !== true) throw new Error('base raycast picking did not log its name');
await page.screenshot({ path: '/tmp/slot-app.png' });

console.log('smoke test passed');
console.log({ initial, reset, console: messages });
await browser.close();
