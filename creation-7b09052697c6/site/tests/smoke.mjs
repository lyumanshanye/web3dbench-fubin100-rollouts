import { chromium } from "playwright";

const baseUrl = process.env.APP_URL || "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => {
  if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
});
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("favicon.ico")) errors.push(message.text());
});

await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.garden?.scene?.environment);

const structure = await page.evaluate(() => {
  const { scene, camera, renderer, fountain } = window.garden;
  const named = (name) => scene.children.filter((child) => child.name === name);
  const trees = named("tree");
  const bushes = named("bush");
  const lights = scene.children.filter((child) => child.isLight);
  return {
    canvas: renderer.domElement instanceof HTMLCanvasElement,
    toneMapping: renderer.toneMapping,
    background: Boolean(scene.background),
    environment: Boolean(scene.environment),
    camera: camera.position.toArray(),
    fountain: {
      name: fountain.name,
      meshes: fountain.children.length,
      radius: fountain.children.map((mesh) => mesh.geometry.parameters.radiusTop),
      heights: fountain.children.map((mesh) => mesh.geometry.parameters.height),
      y: fountain.children.map((mesh) => mesh.position.y),
    },
    trees: trees.map((tree) => tree.position.toArray()),
    bushes: bushes.map((bush) => bush.position.toArray()),
    lights: lights.map((light) => ({ type: light.type, intensity: light.intensity })),
    ground: scene.children.find((child) => child.geometry?.type === "PlaneGeometry")?.geometry.parameters,
  };
});

const fountainPoint = await page.evaluate(() => {
  const { camera, fountain, THREE } = window.garden;
  const point = new THREE.Vector3(0, 0.8, 0);
  fountain.localToWorld(point);
  point.project(camera);
  return {
    x: (point.x + 1) * innerWidth / 2,
    y: (1 - point.y) * innerHeight / 2,
  };
});
await page.mouse.click(fountainPoint.x, fountainPoint.y);
const firstPick = await page.evaluate(() => window.__picks.slice());
const fountainEmissive = await page.evaluate(() =>
  window.garden.fountain.children.map((mesh) => mesh.material.emissive.getHex()),
);

const treePoint = await page.evaluate(() => {
  const { camera, scene, THREE } = window.garden;
  const tree = scene.children.find((child) => child.name === "tree" && child.position.x > 0 && child.position.z > 0);
  const point = new THREE.Vector3(0, 2.5, 0);
  tree.localToWorld(point);
  point.project(camera);
  return {
    x: (point.x + 1) * innerWidth / 2,
    y: (1 - point.y) * innerHeight / 2,
  };
});
await page.mouse.click(treePoint.x, treePoint.y);
const treePick = await page.evaluate(() => {
  const tree = window.garden.scene.children.find((child) => child.name === "tree" && child.position.x > 0 && child.position.z > 0);
  return {
    picks: window.__picks.slice(),
    emissive: tree.children.map((mesh) => mesh.material.emissive.getHex()),
  };
});

await page.mouse.click(10, 700);
const clearedEmissive = await page.evaluate(() =>
  window.garden.fountain.children.map((mesh) => mesh.material.emissive.getHex()),
);

console.log(JSON.stringify({ structure, firstPick, fountainEmissive, treePick, clearedEmissive, errors }, null, 2));
await page.screenshot({ path: "garden.png" });
await browser.close();

if (errors.length) process.exitCode = 1;
