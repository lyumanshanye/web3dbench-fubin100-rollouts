import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FBXLoader } from "./vendor/FBXLoader.js";

const CRATE_URL = "./fixtures/wooden_crate_01_1k.fbx";
const TEXTURE_URL = "./fixtures/textures/wooden_crate_01_diff_1k.jpg";
const LAYOUT = [[0, 0], [1.1, 0], [0, 1.1], [1.1, 1.1], [0.55, 0.55], [0.55, 0.55]];
const HIGHLIGHT = 0x2266ff;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9d3c9);
scene.fog = new THREE.Fog(0xd9d3c9, 10, 23);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.screenSpacePanning = true;

scene.add(new THREE.HemisphereLight(0xfff9ed, 0x66594a, 2.1));
const keyLight = new THREE.DirectionalLight(0xfff2d8, 3.2);
keyLight.position.set(-4, 8, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -6;
keyLight.shadow.camera.right = 6;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -6;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xaac6e8, 1.1);
rimLight.position.set(5, 4, -5);
scene.add(rimLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x968c7d, roughness: 0.93, metalness: 0 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const crateGroup = new THREE.Group();
scene.add(crateGroup);
const crates = [];
const highlighted = new Set();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pressedAt = null;

function applyMaterial(root, texture) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.8,
      metalness: 0,
    });
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

function setHighlight(crate, active) {
  crate.traverse((child) => {
    if (!child.isMesh) return;
    child.material.emissive.setHex(active ? HIGHLIGHT : 0x000000);
    child.material.emissiveIntensity = active ? 0.6 : 1;
  });
}

function getCorners(box) {
  const { min, max } = box;
  return [
    [min.x, min.y, min.z], [max.x, min.y, min.z],
    [min.x, max.y, min.z], [max.x, max.y, min.z],
    [min.x, min.y, max.z], [max.x, min.y, max.z],
    [min.x, max.y, max.z], [max.x, max.y, max.z],
  ].map((point) => new THREE.Vector3(...point));
}

function frameCamera(box) {
  const center = box.getCenter(new THREE.Vector3());
  const corners = getCorners(box);
  const direction = new THREE.Vector3(1, 0.8, 1).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const margin = 0.1;
  const aspect = window.innerWidth / window.innerHeight;
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanX = tanY * aspect;
  const forward = direction.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, up).normalize();
  const trueUp = new THREE.Vector3().crossVectors(right, forward).normalize();

  const fits = (distance) => {
    const testCamera = camera.clone();
    testCamera.position.copy(center).addScaledVector(direction, distance);
    testCamera.lookAt(center);
    testCamera.updateMatrixWorld();
    testCamera.updateProjectionMatrix();
    return corners.every((corner) => {
      const ndc = corner.clone().project(testCamera);
      return Math.abs(ndc.x) <= 1 - 2 * margin && Math.abs(ndc.y) <= 1 - 2 * margin;
    });
  };

  let lower = 0;
  for (const corner of corners) {
    const offset = corner.clone().sub(center);
    const depth = offset.dot(forward);
    const x = Math.abs(offset.dot(right));
    const y = Math.abs(offset.dot(trueUp));
    lower = Math.max(lower, x / tanX - depth, y / tanY - depth);
  }
  let upper = Math.max(1, lower * 2);
  while (!fits(upper)) upper *= 1.5;
  for (let i = 0; i < 60; i += 1) {
    const middle = (lower + upper) / 2;
    if (fits(middle)) upper = middle;
    else lower = middle;
  }
  const distance = upper * 0.99999;
  camera.position.copy(center).addScaledVector(direction, distance);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  controls.target.copy(center);
  controls.update();
  return { distance, center };
}

function projectedExtent(box) {
  const corners = getCorners(box);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const corner of corners) {
    const point = corner.clone().project(camera);
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  return {
    minX, maxX, minY, maxY,
    marginX: (2 - (maxX - minX)) / 4,
    marginY: (2 - (maxY - minY)) / 4,
  };
}

function clearHighlights() {
  highlighted.forEach((index) => setHighlight(crates[index], false));
  highlighted.clear();
}

renderer.domElement.addEventListener("pointerdown", (event) => {
  pressedAt = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener("pointerup", (event) => {
  if (!pressedAt) return;
  const moved = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
  pressedAt = null;
  if (moved > 5) return;
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(crates, true);
  if (hits.length === 0) {
    clearHighlights();
    return;
  }
  let object = hits[0].object;
  while (object && !crates.includes(object)) object = object.parent;
  const index = crates.indexOf(object);
  if (index < 0) return;
  const active = !highlighted.has(index);
  setHighlight(crates[index], active);
  if (active) highlighted.add(index);
  else highlighted.delete(index);
});

window.log_stat = () => JSON.stringify({
  crateCount: crates.length,
  measurement: window.measurement,
  highlighted: [...highlighted].sort((a, b) => a - b),
});
window.stackInfo = null;

async function init() {
  const loader = new FBXLoader().setPath("./fixtures/");
  const textureLoader = new THREE.TextureLoader();
  const [model, texture] = await Promise.all([
    loader.loadAsync("wooden_crate_01_1k.fbx"),
    textureLoader.loadAsync(TEXTURE_URL),
  ]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const sourceBox = new THREE.Box3().setFromObject(model);
  const size = sourceBox.getSize(new THREE.Vector3());
  const center = sourceBox.getCenter(new THREE.Vector3());
  const components = [size.x, size.y, size.z];
  const longestAxis = ["x", "y", "z"][components.indexOf(Math.max(...components))];
  const scale = 1 / Math.max(size.x, size.y, size.z);

  const root = new THREE.Group();
  root.name = "NormalizedCrate";
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  root.add(model);
  root.updateMatrixWorld(true);
  applyMaterial(root, texture);
  const normalized = root.clone(true);

  const h = size.y * scale;
  const heights = [h / 2, h / 2, h / 2, h / 2, 1.5 * h, 2.5 * h];
  LAYOUT.forEach(([x, z], index) => {
    const crate = normalized.clone(true);
    crate.name = `Crate_${index}`;
    crate.position.set(x, heights[index], z);
    crate.userData.index = index;
    crateGroup.add(crate);
    crates.push(crate);
  });
  crateGroup.updateMatrixWorld(true);

  window.measurement = {
    size: [size.x, size.y, size.z],
    longestAxis,
    scale,
  };

  const stackBox = new THREE.Box3().setFromObject(crateGroup);
  const framing = frameCamera(stackBox);
  window.stackInfo = {
    boundingBox: { min: stackBox.min.toArray(), max: stackBox.max.toArray() },
    crates: crates.map((crate) => ({
      index: crate.userData.index,
      position: crate.position.toArray(),
    })),
    camera: {
      position: camera.position.toArray(),
      target: controls.target.toArray(),
      distance: framing.distance,
      projectedExtent: projectedExtent(stackBox),
    },
  };
  document.querySelector("#loading").classList.add("hidden");
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

init().catch((error) => {
  console.error(error);
  document.querySelector("#loading").textContent = `Could not load crate: ${error.message}`;
});
