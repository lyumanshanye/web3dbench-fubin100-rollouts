import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
page.on('pageerror', (error) => errors.push(error.message));

try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const initial = await page.evaluate(() => ({
    metrics: window.getMeshMetrics(),
    camera: window.getCameraPose(),
    state: window.getSceneState()
  }));
  assert.equal(initial.metrics.triangleCount, 2892);
  assert.deepEqual(initial.state.instanceX, [-0.5, 0.5]);
  assert.deepEqual(initial.state.instanceScaleX, [1, -1]);
  assert.ok(initial.state.grounded);

  for (const [separation, tilt] of [[0.2, -45], [3, 45], [2.1, 17.3]]) {
    const state = await page.evaluate(([s, t]) => {
      window.setSeparation(s);
      window.setTilt(t);
      return window.getSceneState();
    }, [separation, tilt]);
    assert.equal(state.separation, separation);
    assert.equal(state.tilt, tilt);
    assert.ok(state.grounded, `not grounded at ${separation}/${tilt}: ${state.lowestY}`);
  }

  await page.evaluate(() => { window.setSeparation(1); window.setTilt(0); });
  const bounds = await page.locator('#scene').boundingBox();
  const screenPositions = await page.evaluate(() => window.getInstanceScreenPositions());
  for (const index of [0, 1]) {
    const point = screenPositions[index];
    await page.mouse.move(point.x * bounds.width, point.y * bounds.height);
    assert.equal(await page.evaluate(() => window.getPickedIndex()), index);
  }
  await page.mouse.move(bounds.width / 2, 10);
  assert.equal(await page.evaluate(() => window.getPickedIndex()), -1);

  const reset = await page.evaluate(() => {
    window.setSeparation(9);
    window.setTilt(-90);
    window.resetScene();
    return { camera: window.getCameraPose(), state: window.getSceneState(), picked: window.getPickedIndex() };
  });
  assert.equal(reset.state.separation, 1);
  assert.equal(reset.state.tilt, 0);
  assert.ok(reset.state.grounded);
  assert.equal(reset.picked, -1);
  for (const key of ['position', 'quaternion', 'target']) {
    reset.camera[key].forEach((value, index) => assert.ok(Math.abs(value - initial.camera[key][index]) < 1e-9));
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ ok: true, metrics: initial.metrics, camera: initial.camera, errors }, null, 2));
} finally {
  await browser.close();
}

