import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const DEFAULTS = { separation: 1, tilt: 0 };
const LIMITS = { separation: [0.2, 3], tilt: [-45, 45] };
const GROUND_CLEARANCE = 0.001;

const canvas = document.querySelector('#scene');
const separationInput = document.querySelector('#separation');
const tiltInput = document.querySelector('#tilt');
const separationValue = document.querySelector('#separation-value');
const tiltValue = document.querySelector('#tilt-value');
const status = document.querySelector('#status');
const metricsReadout = document.querySelector('#metrics');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x111719, 0.035);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.001, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = false;
controls.minDistance = 0.01;
controls.maxDistance = 100;

scene.add(new THREE.HemisphereLight(0xc9e4dc, 0x263331, 1.8));
const keyLight = new THREE.DirectionalLight(0xf5e7d0, 2.7);
keyLight.position.set(-2.5, 5, 3.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
Object.assign(keyLight.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 14 });
keyLight.shadow.bias = -0.0002;
keyLight.shadow.normalBias = 0.012;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x8cbab2, 1.25);
rimLight.position.set(3, 1.5, -3);
scene.add(rimLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x182120, roughness: 0.86, metalness: 0.02 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.002;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(40, 40, 0x526b62, 0x2d3b37);
grid.material.transparent = true;
grid.material.opacity = 0.3;
grid.position.y = 0.0005;
scene.add(grid);

const pair = new THREE.Group();
pair.name = 'mirrored-pair';
scene.add(pair);

const instances = [];
const pickables = [];
let meshMetrics = null;
let separation = DEFAULTS.separation;
let tilt = DEFAULTS.tilt;
let pickedIndex = -1;
let sceneReady = false;
let pointerDownPosition = null;
let initialCameraPosition = null;
let initialTarget = null;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const worldBounds = new THREE.Box3();
const tempBox = new THREE.Box3();

function clamp(value, [min, max]) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.min(max, Math.max(min, numeric)) : min;
}

function updateGrounding() {
  pair.position.y = 0;
  pair.updateWorldMatrix(true, true);
  tempBox.setFromObject(pair, true);
  pair.position.y = tempBox.isEmpty() ? 0 : -tempBox.min.y + GROUND_CLEARANCE;
  pair.updateWorldMatrix(true, true);
}

function applyTransforms() {
  pair.rotation.set(0, 0, THREE.MathUtils.degToRad(tilt));
  instances[0].position.x = -separation / 2;
  instances[1].position.x = separation / 2;
  updateGrounding();
}

function updateReadout() {
  separationInput.value = String(separation);
  tiltInput.value = String(tilt);
  separationValue.value = separation.toFixed(2);
  tiltValue.value = `${tilt.toFixed(1).replace(/\.0$/, '')}\u00b0`;
}

function setSeparation(value) {
  if (value === undefined || value === null || value === '') return separation;
  separation = clamp(value, LIMITS.separation);
  if (sceneReady) applyTransforms();
  updateReadout();
  return separation;
}

function setTilt(value) {
  if (value === undefined || value === null || value === '') return tilt;
  tilt = clamp(value, LIMITS.tilt);
  if (sceneReady) applyTransforms();
  updateReadout();
  return tilt;
}

function setHighlight(index) {
  pickedIndex = instances.some((mesh) => mesh.userData.index === index) ? index : -1;
  for (const mesh of instances) {
    const selected = mesh.userData.index === pickedIndex;
    mesh.material.emissive.setHex(selected ? 0x80c7af : 0x000000);
    mesh.material.emissiveIntensity = selected ? 0.6 : 0;
  }
  return pickedIndex;
}

function pickAt(clientX, clientY) {
  if (!sceneReady) return -1;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickables, false)[0];
  return setHighlight(hit ? hit.object.userData.index : -1);
}

function getMeshMetrics() {
  if (!meshMetrics) return null;
  return {
    min: [...meshMetrics.min],
    max: [...meshMetrics.max],
    size: [...meshMetrics.size],
    center: [...meshMetrics.center],
    triangleCount: meshMetrics.triangleCount
  };
}

function frameCamera() {
  pair.updateWorldMatrix(true, true);
  worldBounds.setFromObject(pair, true);
  const size = worldBounds.getSize(new THREE.Vector3());
  const center = worldBounds.getCenter(new THREE.Vector3());
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const tanV = Math.tan(verticalFov / 2);
  const desktop = window.innerWidth >= 721;
  const target = center.clone().add(new THREE.Vector3(desktop ? size.x * 0.19 : 0, size.y * (desktop ? 0.07 : 0.25), 0));
  const direction = new THREE.Vector3(1.15, 0.72, 1.55).normalize();
  const probeCamera = camera.clone();
  const corners = [];
  for (const x of [worldBounds.min.x, worldBounds.max.x]) {
    for (const y of [worldBounds.min.y, worldBounds.max.y]) {
      for (const z of [worldBounds.min.z, worldBounds.max.z]) corners.push(new THREE.Vector3(x, y, z));
    }
  }
  let distance = Math.max(size.y, size.z) / (2 * tanV);
  for (let iteration = 0; iteration < 4; iteration += 1) {
    probeCamera.position.copy(target).addScaledVector(direction, distance);
    probeCamera.lookAt(target);
    probeCamera.updateMatrixWorld();
    let required = distance;
    for (const corner of corners) {
      const projected = corner.clone().project(probeCamera);
      required = Math.max(required, distance * Math.abs(projected.y) / (desktop ? 0.8 : 0.48), distance * Math.abs(projected.x) / 0.8);
    }
    if (required <= distance * 1.001) break;
    distance = required;
  }

  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.near = Math.max(0.001, distance / 100);
  camera.far = Math.max(100, distance * 10);
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  camera.updateMatrixWorld();
  controls.update();
  initialCameraPosition = camera.position.clone();
  initialTarget = controls.target.clone();
}

function resetScene() {
  setSeparation(DEFAULTS.separation);
  setTilt(DEFAULTS.tilt);
  setHighlight(-1);
  if (initialCameraPosition) {
    camera.position.copy(initialCameraPosition);
    controls.target.copy(initialTarget);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    controls.update();
  }
}

function createInstances(geometry) {
  for (let index = 0; index < 2; index += 1) {
    const material = new THREE.MeshStandardMaterial({
      color: 0x9bb0a5,
      roughness: 0.38,
      metalness: 0.62,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `support-leg-${index + 1}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.index = index;
    mesh.scale.x = index === 1 ? -1 : 1;
    instances.push(mesh);
    pickables.push(mesh);
    pair.add(mesh);
  }
}

function prepareGeometry(geometry) {
  geometry.computeBoundingBox();
  geometry.computeVertexNormals();
  const bounds = geometry.boundingBox;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const maxExtent = Math.max(size.x, size.y, size.z);
  if (!(maxExtent > 0)) throw new Error('The mesh has no measurable extent.');

  meshMetrics = {
    min: bounds.min.toArray(),
    max: bounds.max.toArray(),
    size: size.toArray(),
    center: center.toArray(),
    triangleCount: geometry.attributes.position.count / 3
  };

  geometry.translate(-center.x, -center.y, -center.z);
  geometry.scale(1 / maxExtent, 1 / maxExtent, 1 / maxExtent);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  createInstances(geometry);
}

function loadMesh() {
  return new STLLoader()
    .loadAsync('./fixtures/X108G_legs.stl')
    .then((geometry) => {
      prepareGeometry(geometry);
      sceneReady = true;
      applyTransforms();
      frameCamera();
      const size = meshMetrics.size;
      metricsReadout.textContent =
        `${new Intl.NumberFormat('en-US').format(meshMetrics.triangleCount)} tris  |  ` +
        `bbox ${size.map((value) => value.toFixed(3)).join(' \u00d7 ')}`;
      status.textContent = 'Ready';
      window.dispatchEvent(new CustomEvent('meshready'));
    document.body.dataset.ready = 'true';
    })
    .catch((error) => {
      console.error(error);
      status.textContent = `Could not load mesh: ${error.message}`;
    });
}

window.getMeshMetrics = getMeshMetrics;
window.setSeparation = setSeparation;
window.setTilt = setTilt;
window.getPickedIndex = () => pickedIndex;
window.resetScene = resetScene;
window.getInstanceScreenPositions = () => instances.map((mesh) => {
  const point = new THREE.Vector3();
  mesh.geometry.boundingBox.getCenter(point);
  mesh.localToWorld(point);
  point.project(camera);
  return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
});
window.getCameraPose = () => ({
  position: camera.position.toArray(),
  quaternion: camera.quaternion.toArray(),
  target: controls.target.toArray()
});
window.getSceneState = () => {
  pair.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(pair, true);
  return {
    separation,
    tilt,
    grounded: Math.abs(bounds.min.y) < 0.01,
    lowestY: bounds.min.y,
    instanceX: instances.map((mesh) => mesh.position.x),
    instanceScaleX: instances.map((mesh) => mesh.scale.x),
    cameraPosition: camera.position.toArray(),
    cameraTarget: controls.target.toArray()
  };
};

separationInput.addEventListener('input', () => setSeparation(separationInput.value));
tiltInput.addEventListener('input', () => setTilt(tiltInput.value));
document.querySelector('#reset').addEventListener('click', resetScene);
canvas.addEventListener('pointerdown', (event) => {
  pointerDownPosition = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => pickAt(event.clientX, event.clientY));
canvas.addEventListener('pointerup', (event) => {
  if (!pointerDownPosition) return;
  const moved = Math.hypot(event.clientX - pointerDownPosition.x, event.clientY - pointerDownPosition.y);
  pointerDownPosition = null;
  if (moved < 4) pickAt(event.clientX, event.clientY);
});
canvas.addEventListener('pointerleave', () => setHighlight(-1));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setHighlight(-1);
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

function render() {
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}

updateReadout();
render();
loadMesh();
