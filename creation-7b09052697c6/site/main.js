import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

window.__picks = window.__picks || [];
window.log_pick = (name) => {
  window.__picks.push(name);
  return window.__picks.length;
};

const viewport = document.querySelector("#viewport");
const selectionLabel = document.querySelector("#selection");
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 8, 18);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 3;
controls.maxDistance = 40;
controls.maxPolarAngle = Math.PI * 0.485;
controls.update();

new RGBELoader().load(
  "./fixtures/symmetrical_garden_1k.hdr",
  (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = texture;
    scene.environment = texture;
  },
  undefined,
  (error) => console.error("Unable to load garden panorama", error),
);

scene.add(new THREE.AmbientLight(0xffffff, 0.3));
const sun = new THREE.DirectionalLight(0xfff3dc, 2.0);
sun.position.set(10, 15, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -22;
sun.shadow.camera.right = 22;
sun.shadow.camera.top = 22;
sun.shadow.camera.bottom = -22;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 55;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x4c7a3d, roughness: 0.95 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const pickableNames = new Set(["fountain", "tree", "bush"]);
const pickableMeshes = [];
const highlightedMeshes = new Set();

function registerPickable(root) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.userData.root = root;
      pickableMeshes.push(child);
    }
  });
}

const fountainMaterial = new THREE.MeshStandardMaterial({
  color: 0xc9c4b2,
  roughness: 0.6,
  metalness: 0.05,
  emissive: 0x000000,
});
const fountain = new THREE.Group();
fountain.name = "fountain";

const rim = new THREE.Mesh(
  new THREE.CylinderGeometry(2.0, 2.0, 0.8, 64),
  fountainMaterial,
);
rim.position.y = 0.4;
rim.castShadow = true;
rim.receiveShadow = true;
fountain.add(rim);

const column = new THREE.Mesh(
  new THREE.CylinderGeometry(1.2, 1.2, 1.2, 64),
  fountainMaterial,
);
column.position.y = 0.6;
column.castShadow = true;
column.receiveShadow = true;
fountain.add(column);

scene.add(fountain);
registerPickable(fountain);

const treeFoliageMaterial = new THREE.MeshStandardMaterial({
  color: 0x2f6339,
  roughness: 0.85,
  emissive: 0x000000,
});
const trunkMaterial = new THREE.MeshStandardMaterial({
  color: 0x67452b,
  roughness: 0.9,
  emissive: 0x000000,
});
const bushMaterial = new THREE.MeshStandardMaterial({
  color: 0x3d753e,
  roughness: 0.9,
  emissive: 0x000000,
});

function createTree(x, z) {
  const tree = new THREE.Group();
  tree.name = "tree";
  tree.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 1.0, 16),
    trunkMaterial,
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 3.0, 32),
    treeFoliageMaterial,
  );
  canopy.position.y = 2.5;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  tree.add(canopy);

  scene.add(tree);
  registerPickable(tree);
}

for (const x of [-6, 6]) {
  for (const z of [-8, 8]) createTree(x, z);
}

for (const x of [-3, 3]) {
  for (const z of [-4, 0, 4]) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 20), bushMaterial);
    bush.name = "bush";
    bush.position.set(x, 0.6, z);
    bush.castShadow = true;
    bush.receiveShadow = true;
    scene.add(bush);
    registerPickable(bush);
  }
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPosition = null;

function rootName(object) {
  if (!object) return null;
  const root = object.userData.root || object;
  return pickableNames.has(root.name) ? root.name : null;
}

function setHighlight(root, highlighted) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      material.emissive.setHex(highlighted ? 0x333333 : 0x000000);
    }
    if (highlighted) highlightedMeshes.add(child);
    else highlightedMeshes.delete(child);
  });
}

function clearHighlights() {
  for (const mesh of highlightedMeshes) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) material.emissive.setHex(0x000000);
  }
  highlightedMeshes.clear();
}

renderer.domElement.addEventListener("pointerdown", (event) => {
  pointerDownPosition = { x: event.clientX, y: event.clientY };
});

renderer.domElement.addEventListener("pointerup", (event) => {
  if (!pointerDownPosition) return;
  const moved = Math.hypot(
    event.clientX - pointerDownPosition.x,
    event.clientY - pointerDownPosition.y,
  );
  pointerDownPosition = null;
  if (moved > 5) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hit = raycaster.intersectObjects(pickableMeshes, false)[0];
  const name = rootName(hit?.object);
  if (!name) {
    clearHighlights();
    selectionLabel.textContent = "Nothing selected";
    return;
  }

  clearHighlights();
  setHighlight(hit.object.userData.root, true);
  selectionLabel.textContent = name[0].toUpperCase() + name.slice(1);
  window.log_pick(name);
});

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

window.garden = { scene, camera, renderer, controls, fountain, THREE };
