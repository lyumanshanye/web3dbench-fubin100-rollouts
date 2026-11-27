import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const CELL_SIZE = 2;
const COLUMNS = 4;
const ROWS = 3;
const FACE_COUNT = COLUMNS * ROWS;
const FOOTPRINT = 1.2;
const TARGET = new THREE.Vector3(4, 0, 3);

const selectedFaces = Array.from({ length: FACE_COUNT }, (_, index) => index % 2 === 0);
let activeFace = 0;

const canvas = document.querySelector("#scene");
const tooltip = document.querySelector("#tooltip");
const invertButton = document.querySelector("#invert");
const faceGrid = document.querySelector("#face-grid");
const selectedCount = document.querySelector("#selected-count");
const buildingCount = document.querySelector("#building-count");
const inspectIndex = document.querySelector("#inspect-index");
const attributes = document.querySelector("#attributes");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111310);
scene.fog = new THREE.Fog(0x111310, 20, 42);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(4, 15.5, 17.5);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 8;
controls.maxDistance = 38;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.475;
controls.screenSpacePanning = false;
controls.zoomToCursor = true;
controls.update();

scene.add(new THREE.HemisphereLight(0xc8d4df, 0x292b20, 1.1));

const directionalLight = new THREE.DirectionalLight(0xfff1d5, 2.6);
directionalLight.position.set(-8, 15, 10);
directionalLight.target.position.copy(TARGET);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.set(2048, 2048);
directionalLight.shadow.camera.left = -11;
directionalLight.shadow.camera.right = 11;
directionalLight.shadow.camera.top = 11;
directionalLight.shadow.camera.bottom = -11;
directionalLight.shadow.camera.near = 1;
directionalLight.shadow.camera.far = 36;
directionalLight.shadow.bias = -0.0004;
directionalLight.shadow.normalBias = 0.03;
scene.add(directionalLight);
scene.add(directionalLight.target);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x171a16, roughness: 0.94, metalness: 0.02 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.025;
ground.receiveShadow = true;
scene.add(ground);

const gridHelper = new THREE.GridHelper(38, 38, 0x30342e, 0x242723);
gridHelper.position.y = -0.018;
scene.add(gridHelper);

const gridFaces = new THREE.Mesh(
  new THREE.PlaneGeometry(COLUMNS * CELL_SIZE, ROWS * CELL_SIZE),
  new THREE.MeshBasicMaterial({
    color: 0x2a2e28,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  }),
);
gridFaces.rotation.x = -Math.PI / 2;
gridFaces.position.set(TARGET.x, 0, TARGET.z);
scene.add(gridFaces);

const edgePositions = [];
for (let row = 0; row <= ROWS; row += 1) {
  edgePositions.push(0, 0.006, row * CELL_SIZE, COLUMNS * CELL_SIZE, 0.006, row * CELL_SIZE);
}
for (let column = 0; column <= COLUMNS; column += 1) {
  edgePositions.push(column * CELL_SIZE, 0.006, 0, column * CELL_SIZE, 0.006, ROWS * CELL_SIZE);
}
const edgeGeometry = new THREE.BufferGeometry();
edgeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
const gridEdges = new THREE.LineSegments(
  edgeGeometry,
  new THREE.LineBasicMaterial({ color: 0x7b8274, transparent: true, opacity: 0.58 }),
);
scene.add(gridEdges);

const faceOverlays = Array.from({ length: FACE_COUNT }, (_, index) => {
  const { row, column } = faceCoordinates(index);
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(column * CELL_SIZE + 1, 0.008, row * CELL_SIZE + 1);
  mesh.userData.faceIndex = index;
  scene.add(mesh);
  return mesh;
});

const buildings = new THREE.Group();
buildings.name = "buildings";
scene.add(buildings);

const boxGeometry = new THREE.BoxGeometry(FOOTPRINT, 1, FOOTPRINT);
const edgeForBox = new THREE.EdgesGeometry(boxGeometry);
const outlineMaterial = new THREE.LineBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.24,
});
const buildingMeshes = [];

function faceCoordinates(index) {
  return { row: Math.floor(index / COLUMNS), column: index % COLUMNS };
}

function heightFor(index) {
  return 1 + ((index * 7) % 5) * 0.5;
}

function hueFor(index) {
  return (index * 47) % 360;
}

function buildingData(index) {
  const { row, column } = faceCoordinates(index);
  return {
    elementIndex: index,
    selected: selectedFaces[index],
    height: heightFor(index),
    centerX: column * CELL_SIZE + 1,
    centerZ: row * CELL_SIZE + 1,
    colorHue: hueFor(index),
  };
}

function rebuildBuildings() {
  for (const mesh of buildingMeshes) {
    buildings.remove(mesh);
    mesh.material.dispose();
  }
  buildingMeshes.length = 0;

  for (let index = 0; index < FACE_COUNT; index += 1) {
    if (!selectedFaces[index]) continue;

    const data = buildingData(index);
    const color = new THREE.Color().setHSL(data.colorHue / 360, 0.62, 0.56);
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.67,
      metalness: 0.04,
    });
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.position.set(data.centerX, data.height / 2, data.centerZ);
    mesh.scale.y = data.height;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `building-${index}`;
    mesh.userData.elementIndex = data.elementIndex;
    mesh.userData.selected = data.selected;
    mesh.userData.height = data.height;
    mesh.userData.centerX = data.centerX;
    mesh.userData.centerZ = data.centerZ;
    mesh.userData.colorHue = data.colorHue;

    const outline = new THREE.LineSegments(edgeForBox, outlineMaterial.clone());
    outline.userData.isBuildingOutline = true;
    mesh.add(outline);
    mesh.userData.outline = outline;

    buildings.add(mesh);
    buildingMeshes.push(mesh);
  }

  updateUI();
}

function updateUI() {
  const count = selectedFaces.filter(Boolean).length;
  selectedCount.textContent = String(count);
  buildingCount.textContent = String(buildingMeshes.length);

  for (let index = 0; index < FACE_COUNT; index += 1) {
    const face = faceGrid.children[index];
    face.classList.toggle("selected", selectedFaces[index]);
    face.classList.toggle("active", index === activeFace);
    face.setAttribute("aria-pressed", String(selectedFaces[index]));
    face.title = `Face ${index}: ${selectedFaces[index] ? "selected" : "not selected"}`;

    const overlayMaterial = faceOverlays[index].material;
    if (selectedFaces[index]) {
      overlayMaterial.color.setHSL(hueFor(index) / 360, 0.62, 0.56);
      overlayMaterial.opacity = 0.24;
    } else {
      overlayMaterial.color.set(0x343832);
      overlayMaterial.opacity = 0.08;
    }
  }

  updateInspector();
}

function updateInspector() {
  const data = buildingData(activeFace);
  inspectIndex.textContent = `face ${data.elementIndex}`;
  const rows = [
    ["elementIndex", data.elementIndex],
    ["selected", String(data.selected)],
    ["height", data.height.toFixed(1)],
    ["centerX", data.centerX.toFixed(1)],
    ["centerZ", data.centerZ.toFixed(1)],
    ["colorHue", `${data.colorHue}°`],
  ];
  attributes.replaceChildren(
    ...rows.flatMap(([name, value]) => {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = name;
      dd.textContent = value;
      return [dt, dd];
    }),
  );
}

for (let row = 0; row < ROWS; row += 1) {
  for (let column = 0; column < COLUMNS; column += 1) {
    const index = row * COLUMNS + column;
    const face = document.createElement("button");
    face.type = "button";
    face.className = "face";
    face.dataset.index = String(index);
    face.textContent = String(index);
    face.addEventListener("click", () => {
      selectedFaces[index] = !selectedFaces[index];
      activeFace = index;
      rebuildBuildings();
    });
    face.addEventListener("mouseenter", () => {
      activeFace = index;
      updateUI();
    });
    faceGrid.append(face);
  }
}

invertButton.addEventListener("click", () => {
  for (let index = 0; index < FACE_COUNT; index += 1) {
    selectedFaces[index] = !selectedFaces[index];
  }
  rebuildBuildings();
});

window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "i" && !event.metaKey && !event.ctrlKey && !event.altKey) {
    invertButton.click();
  }
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function hitTest(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(buildingMeshes, false)[0];
}

canvas.addEventListener("pointermove", (event) => {
  const hit = hitTest(event);
  if (!hit) {
    tooltip.hidden = true;
    canvas.style.cursor = "grab";
    return;
  }
  const data = hit.object.userData;
  activeFace = data.elementIndex;
  updateUI();
  tooltip.hidden = false;
  tooltip.style.left = `${event.clientX}px`;
  tooltip.style.top = `${event.clientY}px`;
  tooltip.textContent = `Element ${data.elementIndex} · h ${data.height.toFixed(1)}`;
  canvas.style.cursor = "pointer";
});

canvas.addEventListener("pointerleave", () => {
  tooltip.hidden = true;
  canvas.style.cursor = "";
});

window.log_stat = () => ({
  totalFaces: FACE_COUNT,
  selectedCount: selectedFaces.filter(Boolean).length,
  buildings: buildingMeshes
    .map((mesh) => ({
      elementIndex: mesh.userData.elementIndex,
      selected: mesh.userData.selected,
      height: mesh.userData.height,
      centerX: mesh.userData.centerX,
      centerZ: mesh.userData.centerZ,
      colorHue: mesh.userData.colorHue,
    }))
    .sort((a, b) => a.elementIndex - b.elementIndex),
});

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const compact = width <= 720;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.setViewOffset(width, height, compact ? 0 : -120, 0, width, height);
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resize);

resize();
rebuildBuildings();

function animate() {
  controls.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);
