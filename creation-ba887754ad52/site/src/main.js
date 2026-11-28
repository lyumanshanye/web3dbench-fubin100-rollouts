import * as THREE from "three";
import {
  BODY_COUNT,
  NEUTRAL_COLOR,
  PALETTE,
  SET_IDS,
  STORAGE_KEY,
  colorForBody,
  createSets,
  hex6,
  readStorage,
  serializableSets,
} from "./sets.js";

const canvas = document.querySelector("#scene");
const setTabs = document.querySelector("#set-tabs");
const setNameInput = document.querySelector("#set-name");
const overrideInput = document.querySelector("#override-color");
const paletteEl = document.querySelector("#palette");
const colorReadout = document.querySelector("#color-readout");
const memberSummary = document.querySelector("#member-summary");
const bodyList = document.querySelector("#body-list");
const resetButton = document.querySelector("#reset");
const saveButton = document.querySelector("#save");
const statusEl = document.querySelector("#status");

let sets = createSets();
let activeSetId = SET_IDS[0];
let statusTimer = 0;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x111317);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x111317, 18, 34);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 8, 12);
camera.lookAt(0, 0, 0);
const overviewTarget = new THREE.Vector3(0, 0, 0);
const spawnPosition = camera.position.clone();

scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x22252c, 1.8));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
keyLight.position.set(5, 10, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -9;
keyLight.shadow.camera.right = 9;
keyLight.shadow.camera.top = 9;
keyLight.shadow.camera.bottom = -9;
scene.add(keyLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x292d34, roughness: 0.94, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(30, 30, 0x454b56, 0x333841);
grid.position.y = 0.002;
scene.add(grid);

const bodies = [];
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

for (let index = 0; index < BODY_COUNT; index += 1) {
  const column = index % 4;
  const row = Math.floor(index / 4);
  const material = new THREE.MeshBasicMaterial({
    color: NEUTRAL_COLOR,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set((column - 1.5) * 2, 0.5, (row - 1) * 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.bodyIndex = index;
  const outline = new THREE.LineSegments(boxGeometry, new THREE.MeshBasicMaterial({
    color: 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  }));
  outline.raycast = () => {};
  mesh.add(outline);
  scene.add(mesh);
  bodies.push(mesh);
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

function activeSet() {
  return sets.find((set) => set.id === activeSetId);
}

function ownerOf(bodyIndex) {
  return sets.find((set) => set.dagSetMembers.includes(bodyIndex)) ?? null;
}

function showStatus(message) {
  window.clearTimeout(statusTimer);
  statusEl.textContent = message;
  statusTimer = window.setTimeout(() => {
    statusEl.textContent = "";
  }, 2600);
}

function applyColors() {
  for (let index = 0; index < bodies.length; index += 1) {
    const body = bodies[index];
    const color = colorForBody(sets, index);
    body.material.color.setHex(color);
    body.material.needsUpdate = true;

    const isActiveMember = ownerOf(index)?.id === activeSetId;
    const isMember = Boolean(ownerOf(index));
    body.scale.setScalar(isMember ? 1.045 : 1);
    body.children[0].material.opacity = isActiveMember ? 1 : isMember ? 0.75 : 0.28;
    body.children[0].material.color.setHex(isMember ? 0xffffff : 0x0d0f12);
  }
}

function renderSetTabs() {
  setTabs.replaceChildren();
  for (const set of sets) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "set-tab";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(set.id === activeSetId));
    button.title = `${set.id}: ${set.name}`;
    button.textContent = set.name || set.id;
    button.addEventListener("click", () => {
      activeSetId = set.id;
      renderUI();
      applyColors();
    });
    setTabs.append(button);
  }
}

function renderPalette() {
  paletteEl.replaceChildren();
  const set = activeSet();
  PALETTE.forEach((color, index) => {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.setAttribute("role", "radio");
    swatch.setAttribute("aria-checked", String(index === set.componentColor));
    swatch.setAttribute("aria-label", `Color ${index}: #${hex6(color)}`);
    swatch.title = `#${hex6(color)}`;
    swatch.style.background = `#${hex6(color)}`;
    swatch.disabled = !set.overrideDefaultComponentColor;
    swatch.addEventListener("click", () => {
      set.componentColor = index;
      applyColors();
      renderUI();
    });
    paletteEl.append(swatch);
  });
}

function renderBodyList() {
  bodyList.replaceChildren();
  for (let index = 0; index < BODY_COUNT; index += 1) {
    const owner = ownerOf(index);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "body-chip";
    if (owner) button.classList.add("member");
    if (owner?.id === activeSetId) button.classList.add("active-set");
    button.title = `Body ${index}`;
    button.setAttribute("aria-pressed", String(owner?.id === activeSetId));
    button.setAttribute("aria-label", `Body ${index}${owner ? ` member of ${owner.name}` : ""}`);

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = `#${hex6(colorForBody(sets, index))}`;

    const label = document.createElement("span");
    label.className = "set-label";
    label.textContent = owner ? `B${index} · ${SET_IDS.indexOf(owner.id)}` : `B${index}`;

    button.append(dot, label);
    button.addEventListener("click", () => toggleBody(index));
    bodyList.append(button);
  }
}

function renderUI() {
  const set = activeSet();
  renderSetTabs();
  setNameInput.value = set.name;
  overrideInput.checked = set.overrideDefaultComponentColor;
  renderPalette();
  renderBodyList();

  colorReadout.textContent = `Default #${hex6(NEUTRAL_COLOR)} → ${
    set.overrideDefaultComponentColor ? `#${hex6(PALETTE[set.componentColor])}` : `#${hex6(NEUTRAL_COLOR)}`
  }`;
  memberSummary.textContent = `${set.dagSetMembers.length} member${
    set.dagSetMembers.length === 1 ? "" : "s"
  } in ${set.id}`;
}

function toggleBody(index) {
  const set = activeSet();
  for (const candidate of sets) {
    candidate.dagSetMembers = candidate.dagSetMembers.filter((body) => body !== index);
  }
  if (!set.dagSetMembers.includes(index)) {
    set.dagSetMembers.push(index);
    set.dagSetMembers.sort((a, b) => a - b);
    showStatus(`Body ${index} added to ${set.name}`);
  } else {
    showStatus(`Body ${index} removed from ${set.name}`);
  }
  applyColors();
  renderUI();
}

function clearLocalStorage() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable in restricted browsing contexts.
  }
}

function reset() {
  clearLocalStorage();
  sets = createSets();
  activeSetId = SET_IDS[0];
  resetOrbit();
  applyColors();
  renderUI();
  showStatus("All sets reset");
}

function saveSets() {
  const json = JSON.stringify(serializableSets(sets));
  try {
    localStorage.setItem(STORAGE_KEY, json);
    showStatus("Saved to localStorage");
  } catch {
    showStatus("Could not access localStorage");
  }
  return json;
}

function loadSets() {
  const restored = readStorage();
  if (!restored) {
    applyColors();
    renderUI();
    return 0;
  }
  sets = restored;
  if (!sets.some((set) => set.id === activeSetId)) activeSetId = SET_IDS[0];
  applyColors();
  renderUI();
  return sets.length;
}

function pickBody(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(bodies, false)[0];
  return hit ? hit.object : null;
}

function hoverBody(event) {
  const hit = pickBody(event);
  canvas.style.cursor = hit ? "pointer" : "default";
  for (let index = 0; index < bodies.length; index += 1) {
    const body = bodies[index];
    const isHovered = body === hit;
    body.material.color.setHex(colorForBody(sets, index));
    body.material.color.multiplyScalar(isHovered ? 1.2 : 1);
  }
}

function applyBodyColor(index) {
  bodies[index].material.color.setHex(colorForBody(sets, index));

}

let dragStart = null;
let orbitAzimuth = 0;
let orbitElevation = 0;

function resetOrbit() {
  orbitAzimuth = 0;
  orbitElevation = 0;
  camera.position.copy(spawnPosition);
  updateCamera();
}

function orbitCamera(azimuth, elevation) {
  const spherical = new THREE.Spherical().setFromVector3(spawnPosition.clone().sub(overviewTarget));
  spherical.theta += azimuth;
  spherical.phi = THREE.MathUtils.clamp(spherical.phi + elevation, 0.22, 1.48);
  camera.position.copy(overviewTarget).add(new THREE.Vector3().setFromSpherical(spherical));
  updateCamera();
}

canvas.addEventListener("pointermove", (event) => {
  if (dragStart) {
    orbitCamera((event.clientX - dragStart.x) * -0.005, (event.clientY - dragStart.y) * -0.005);
    dragStart.x = event.clientX;
    dragStart.y = event.clientY;
    return;
  }
  hoverBody(event);
});
canvas.addEventListener("pointerleave", () => {
  canvas.style.cursor = "default";
  for (let index = 0; index < bodies.length; index += 1) applyBodyColor(index);
});
canvas.addEventListener("pointerdown", (event) => {
  pointerDown = { x: event.clientX, y: event.clientY };
  dragStart = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointerup", (event) => {
  if (!pointerDown) return;
  const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  pointerDown = null;
  dragStart = null;
  if (moved > 5) return;
  const body = pickBody(event);
  if (body) toggleBody(body.userData.bodyIndex);
});
canvas.addEventListener("dblclick", resetOrbit);

setNameInput.addEventListener("input", () => {
  activeSet().name = setNameInput.value.slice(0, 40);
  renderSetTabs();
  renderBodyList();
});

overrideInput.addEventListener("change", () => {
  activeSet().overrideDefaultComponentColor = overrideInput.checked;
  applyColors();
  renderUI();
});

resetButton.addEventListener("click", reset);
saveButton.addEventListener("click", () => saveSets());

window.saveSets = function saveSetsFromWindow() {
  return saveSets();
};
window.loadSets = function loadSetsFromWindow() {
  return loadSets();
};
window.reset = reset;
window.log_stat = () => {
  const memberCounts = Object.fromEntries(sets.map((set) => [set.id, set.dagSetMembers.length]));
  const colorOf = Object.fromEntries(
    Array.from({ length: BODY_COUNT }, (_, index) => [index, hex6(colorForBody(sets, index))])
  );
  return { setCount: sets.length, activeSetId, memberCounts, colorOf };
};

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  updateCamera();
}

window.addEventListener("resize", resize);

resize();
loadSets();

function updateCamera() {
  camera.lookAt(overviewTarget);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
}

function animate() {
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
