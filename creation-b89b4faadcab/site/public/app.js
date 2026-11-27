import * as THREE from './three.module.js';

const FIXTURE_URL = '../fixtures/00524212.json';
const status = document.querySelector('#status');
const hud = document.querySelector('#hud');
const slider = document.querySelector('#offset');
const offsetValue = document.querySelector('#offsetValue');
const resetButton = document.querySelector('#reset');

const fixture = await fetch(FIXTURE_URL).then((response) => {
  if (!response.ok) throw new Error(`Could not load fixture: HTTP ${response.status}`);
  return response.json();
});

const entities = fixture.entities;
const byName = (type, name) => {
  const match = Object.values(entities).find((e) => e.type === type && e.name === name);
  if (!match) throw new Error(`Missing ${type} "${name}"`);
  return match;
};
const sketch1 = byName('Sketch', 'Sketch 1');
const sketch2 = byName('Sketch', 'Sketch 2');
const extrude1 = byName('ExtrudeFeature', 'Extrude 1');
const extrude2 = byName('ExtrudeFeature', 'Extrude 2');
const extrude3 = byName('ExtrudeFeature', 'Extrude 3');
const slotProfiles = [...extrude2.profiles, ...extrude3.profiles].map((reference) => reference.profile);

const profileJGC = sketch1.profiles.JGC;
const profileJJy = sketch2.profiles.JJy;
const extrudeHeight = extrude1.extent_one.distance.value;

const rectBounds = (profile) => {
  const points = profile.loops.flatMap((loop) =>
    loop.profile_curves.flatMap((curve) => [curve.start_point, curve.end_point]),
  );
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
    points,
  };
};

const baseBounds = rectBounds(profileJGC);
const outerBounds = rectBounds({ loops: [profileJJy.loops[0]] });
const loopPointYs = (loop) => loop.profile_curves.flatMap((curve) => [curve.start_point.y, curve.end_point.y]);
// Each name in Extrude 2/3 refers to a rectangular section of the slot pattern.
// Most profiles are full rectangles; the three narrow tab profiles hold one Y
// level and are completed from the adjacent vertical edges in this same JSON.
const namedRects = Object.entries(sketch2.profiles)
  .filter(([name]) => slotProfiles.includes(name))
  .map(([name, profile]) => {
    const b = rectBounds(profile);
    const ys = [...new Set(loopPointYs(profile.loops[0]))].sort((a, b) => a - b);
    return { name, bounds: b, ys };
  });
const allNamedYs = [...new Set(namedRects.flatMap((rect) => rect.ys))].sort((a, b) => a - b);
for (const rect of namedRects) {
  if (rect.ys.length >= 2) continue;
  const level = rect.ys[0];
  const upper = allNamedYs.find((value) => value > level + 1e-7);
  rect.bounds.maxY = upper ?? rect.bounds.minY + 0.018;
}
const namedHoles = namedRects.map(({ name, bounds: b }) => ({
  name,
  bounds: b,
  points: [[b.minX, b.maxY], [b.maxX, b.maxY], [b.maxX, b.minY], [b.minX, b.minY]],
}));

const toShape = (bounds) => {
  const shape = new THREE.Shape();
  shape.moveTo(bounds.minX, bounds.maxY);
  shape.lineTo(bounds.maxX, bounds.maxY);
  shape.lineTo(bounds.maxX, bounds.minY);
  shape.lineTo(bounds.minX, bounds.minY);
  shape.closePath();
  return shape;
};
const withHoles = (outer, holes) => {
  const shape = toShape(outer);
  for (const hole of holes) {
    const path = new THREE.Path();
    const [first, ...rest] = hole.points;
    path.moveTo(first[0], first[1]);
    for (const [x, y] of rest) path.lineTo(x, y);
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
};

const makeExtrusion = (shape, depth, material, name) => {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  const position = geometry.attributes.position;
  // Move the CAD profile from shape XY/Z-extrude coordinates to world X/Y/Z.
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    position.setXYZ(i, x, -y, z);
  }
  position.needsUpdate = true;
  // The X-mirroring above reverses winding, so make every triangle point outward.
  const sourceIndex = geometry.index ? Array.from(geometry.index.array) : null;
  const indices = [];
  if (sourceIndex) {
    for (let i = 0; i < sourceIndex.length; i += 3) {
      indices.push(sourceIndex[i], sourceIndex[i + 2], sourceIndex[i + 1]);
    }
  } else {
    for (let i = 0; i < position.count; i += 3) indices.push(i, i + 2, i + 1);
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111925);
scene.fog = new THREE.Fog(0x111925, 4.5, 9);

const baseMaterial = new THREE.MeshLambertMaterial({
  color: 0xc58e57, emissive: 0x000000,
});
const plateMaterial = new THREE.MeshLambertMaterial({
  color: 0x74a9b8, emissive: 0x000000,
});
plateMaterial.side = THREE.DoubleSide;
const highlightColor = new THREE.Color(0xffb35c);

const plateShape = withHoles(outerBounds, namedHoles);

const base = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, extrudeHeight), baseMaterial);
base.name = 'base';
base.castShadow = true;
base.receiveShadow = true;
base.position.set(-0.24, 0.17, extrudeHeight / 2);
base.geometry.computeBoundingBox();
base.userData.localBounds = base.geometry.boundingBox.clone();
base.userData = { ...base.userData, originalMaterial: baseMaterial, color: baseMaterial.color.clone(), extrudeHeight };

const plate = makeExtrusion(plateShape, extrudeHeight, plateMaterial, 'plate');
const defaultClearanceX = 0.24;
plate.geometry.computeBoundingBox();
plate.userData.localBounds = plate.geometry.boundingBox.clone();
plate.userData = { ...plate.userData, originalMaterial: plateMaterial, color: plateMaterial.color.clone(), extrudeHeight };
const platePivot = new THREE.Group();
platePivot.add(plate);
platePivot.position.x = defaultClearanceX;
const applyOffset = (value) => { platePivot.position.x = defaultClearanceX + Number(value); };
applyOffset(slider.value);
scene.add(base, platePivot);


const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshBasicMaterial({ color: 0x172231 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -0.004;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(8, 80, 0x38506a, 0x24364a);
grid.rotation.x = Math.PI / 2;
grid.position.z = -0.002;
grid.material.transparent = true;
grid.material.opacity = 0.55;
scene.add(grid);

scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x45515e, 3.0));
const key = new THREE.DirectionalLight(0xfff0dc, 2.0);
key.position.set(-2.6, -3.6, 4.5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -2;
key.shadow.camera.right = 2;
key.shadow.camera.top = 2;
key.shadow.camera.bottom = -2;
scene.add(key);
const fill = new THREE.DirectionalLight(0x9ecfff, 1.5);
fill.position.set(3, 1, 2.2);
scene.add(fill);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.01, 40);
const center = new THREE.Vector3(0.05, 0, extrudeHeight * 0.47);
const viewDirection = new THREE.Vector3(-1.45, -1.25, 1.3).normalize();
camera.position.copy(center).addScaledVector(viewDirection, 6.8);
camera.lookAt(center);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.prepend(renderer.domElement);

// Minimal orbit control, kept local so the page needs no module CDN.
let dragging = false;
let moved = false;
let lastPointer = null;
let clickStart = null;
const orbitAngles = { azimuth: Math.atan2(viewDirection.x, viewDirection.y), elevation: Math.asin(viewDirection.z), radius: 6.8 };
const updateCamera = () => {
  const cosEl = Math.cos(orbitAngles.elevation);
  const direction = new THREE.Vector3(
    Math.sin(orbitAngles.azimuth) * cosEl,
    Math.cos(orbitAngles.azimuth) * cosEl,
    Math.sin(orbitAngles.elevation),
  );
  camera.position.copy(center).addScaledVector(direction, orbitAngles.radius);
  camera.lookAt(center);
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  dragging = true;
  moved = false;
  clickStart = { x: event.clientX, y: event.clientY };
  lastPointer = { x: event.clientX, y: event.clientY };
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = event.clientX - lastPointer.x;
  const dy = event.clientY - lastPointer.y;
  if (Math.hypot(event.clientX - clickStart.x, event.clientY - clickStart.y) > 4) moved = true;
  orbitAngles.azimuth -= dx * 0.007;
  orbitAngles.elevation = clamp(orbitAngles.elevation + dy * 0.006, -0.2, 1.35);
  lastPointer = { x: event.clientX, y: event.clientY };
  updateCamera();
});
renderer.domElement.addEventListener('pointerup', (event) => {
  if (event.button !== 0) return;
  dragging = false;
  if (!moved) pick(event);
});
renderer.domElement.addEventListener('wheel', (event) => {
  event.preventDefault();
  orbitAngles.radius = clamp(orbitAngles.radius * Math.exp(event.deltaY * 0.001), 1.8, 8);
  updateCamera();
}, { passive: false });

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let highlighted = null;
const setHighlight = (mesh) => {
  if (highlighted) highlighted.material.emissive.set(0x000000);
  highlighted = mesh;
  if (mesh) {
    mesh.material.emissive.copy(highlightColor).multiplyScalar(0.65);
    console.log(mesh.name);
  }
};
const pick = (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects([base, plate], false)[0];
  setHighlight(hit ? hit.object : null);
};

const updateOffset = (value) => {
  slider.value = String(value);
  offsetValue.textContent = Number(value).toFixed(2);
  applyOffset(value);
};
slider.addEventListener('input', () => updateOffset(slider.value));
resetButton.addEventListener('click', () => {
  updateOffset(0);
  setHighlight(null);
});

window.setOffsetX = (value) => {
  const numeric = Number(value);
  updateOffset(clamp(Number.isFinite(numeric) ? numeric : 0, -1, 1));
  return platePivot.position.x;
};
window.log_stat = () => {
  const bounds = (mesh) => {
    mesh.updateWorldMatrix(true, true);
    const box = mesh.userData.localBounds.clone().applyMatrix4(mesh.matrixWorld);
    return { min: box.min.toArray(), max: box.max.toArray() };
  };
  const baseBox = bounds(base);
  const plateBox = bounds(plate);
  const rounded = (array) => array.map((value) => Number(value.toFixed(10)));
  return JSON.stringify({
    baseMin: rounded(baseBox.min),
    baseMax: rounded(baseBox.max),
    plateMin: rounded(plateBox.min),
    plateMax: rounded(plateBox.max),
    plateOffsetX: Number(slider.value),
  });
};

const animate = () => {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
};
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

document.querySelector('#hud').hidden = false;
status.remove();
window.__appReady = true;
console.info(`CAD fixture loaded: ${Object.keys(entities).length} entities, plate cutout bands=${namedHoles.length}, depth=${extrudeHeight}`);
