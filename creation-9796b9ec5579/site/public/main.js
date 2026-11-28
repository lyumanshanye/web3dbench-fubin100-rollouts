import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TILES_PER_ROW = 12;
const ROWS_PER_SLOPE = 8;
const TILE_COUNT = TILES_PER_ROW * ROWS_PER_SLOPE * 2;
const TILE_WIDTH = 0.5;
const TILE_DEPTH = 0.5;
const TILE_THICKNESS = 0.02;
const ROW_OFFSET = 0.25;
const PITCH = THREE.MathUtils.degToRad(35);
const RIDGE_Y = 3.0;
const RIDGE_RADIUS = 0.075;
const sinPitch = Math.sin(PITCH);
const cosPitch = Math.cos(PITCH);
const SLOPE_LENGTH = 4.0;
const SLOPE_HALF_LENGTH = SLOPE_LENGTH / 2;

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a111b);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 6, 9);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.6;
controls.update();

scene.add(new THREE.HemisphereLight(0xd9e9f7, 0x26313b, 1.6));
const sun = new THREE.DirectionalLight(0xfff4e5, 2.4);
sun.position.set(5, 10, 7);
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9fc5e6, 0.65);
fill.position.set(-5, 3, -6);
scene.add(fill);

const textureLoader = new THREE.TextureLoader();
const [diffuseMap, normalMap, roughnessMap] = await Promise.all([
  textureLoader.loadAsync('./grey_roof_tiles_diff_1k.jpg'),
  textureLoader.loadAsync('./grey_roof_tiles_nor_gl_1k.jpg'),
  textureLoader.loadAsync('./grey_roof_tiles_rough_1k.jpg')
]);

diffuseMap.colorSpace = THREE.SRGBColorSpace;
diffuseMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
normalMap.anisotropy = diffuseMap.anisotropy;
roughnessMap.anisotropy = diffuseMap.anisotropy;

const tileMaterial = new THREE.MeshStandardMaterial({
  map: diffuseMap,
  normalMap,
  roughnessMap,
  normalScale: new THREE.Vector2(1, 1),
  metalness: 0.0,
  emissive: 0x000000,
  roughness: 1.0
});

const roofGroup = new THREE.Group();
scene.add(roofGroup);

const deckMaterial = new THREE.MeshStandardMaterial({
  color: 0x6f767a,
  roughness: 0.9,
  metalness: 0.0,
  side: THREE.DoubleSide
});
const gableMaterial = new THREE.MeshStandardMaterial({
  color: 0xaeb4b6,
  roughness: 0.95,
  metalness: 0.0,
  side: THREE.DoubleSide
});
const eaveInset = 0.12;
const eaveY = RIDGE_Y - Math.sqrt(SLOPE_LENGTH ** 2 - eaveInset ** 2) * sinPitch;
const wallHeight = RIDGE_Y - Math.sqrt(SLOPE_LENGTH ** 2 - RIDGE_RADIUS ** 2) * sinPitch;
const ridgeZ = Math.sqrt(SLOPE_LENGTH ** 2 - RIDGE_RADIUS ** 2) * cosPitch;

for (const slopeSide of [1, -1]) {
  const deckGeometry = new THREE.BufferGeometry();
  const deckCorners = [
    -3.0, RIDGE_Y, 0,
    3.0, RIDGE_Y, 0,
    3.0, eaveY, slopeSide * (ridgeZ - eaveInset),
    -3.0, eaveY, slopeSide * (ridgeZ - eaveInset)
  ];
  deckGeometry.setAttribute('position', new THREE.Float32BufferAttribute(deckCorners, 3));
  deckGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  deckGeometry.computeVertexNormals();
  roofGroup.add(new THREE.Mesh(deckGeometry, deckMaterial));
}

function gableWallGeometry() {
  const outline = new THREE.Shape();
  outline.moveTo(-ridgeZ + eaveInset, eaveY);
  outline.lineTo(ridgeZ - eaveInset, eaveY);
  outline.lineTo(0, RIDGE_Y - RIDGE_RADIUS);
  outline.closePath();
  return new THREE.ShapeGeometry(outline);
}

for (const x of [-3.02, 3.02]) {
  const wall = new THREE.Mesh(gableWallGeometry(), gableMaterial);
  wall.position.x = x;
  wall.scale.x = x > 0 ? -1 : 1;
  wall.rotation.y = Math.PI / 2;
  roofGroup.add(wall);
}

const ridge = new THREE.Mesh(
  new THREE.CylinderGeometry(RIDGE_RADIUS, RIDGE_RADIUS, 6.12, 24, 1, false, -Math.PI / 2, Math.PI),
  new THREE.MeshStandardMaterial({ color: 0x707a80, roughness: 0.7, metalness: 0.0 })
);
ridge.rotation.z = Math.PI / 2;
ridge.rotation.x = -Math.PI / 2;
ridge.position.set(0, RIDGE_Y - RIDGE_RADIUS, 0);
roofGroup.add(ridge);

const tileGeometry = new THREE.BoxGeometry(TILE_WIDTH, TILE_THICKNESS, TILE_DEPTH);
tileGeometry.rotateX(-Math.PI / 2);
tileGeometry.translate(0, 0, 0.03);
tileGeometry.computeVertexNormals();

const tiles = new Array(TILE_COUNT);

function buildTile(id, slopeSide, row, col) {
  const x = (col - (TILES_PER_ROW - 1) / 2) * TILE_WIDTH
    + (row % 2 === 1 ? ROW_OFFSET : 0);
  const downSlope = (row + 0.5) * TILE_DEPTH - TILE_DEPTH / 2;
  const slopeNormal = new THREE.Vector3(0, cosPitch, slopeSide * sinPitch);
  const center = new THREE.Vector3(
    x,
    RIDGE_Y - downSlope * sinPitch,
    slopeSide * downSlope * cosPitch
  );
  center.addScaledVector(slopeNormal, TILE_THICKNESS / 2 + 0.03);

  const tile = new THREE.Mesh(tileGeometry, tileMaterial);
  tile.position.copy(center);
  tile.rotation.x = -slopeSide * PITCH;
  tile.userData = {
    tileId: id,
    slopeSide,
    row,
    col,
    downSlope,
    slopeOffset: downSlope - SLOPE_HALF_LENGTH
  };
  tiles[id] = tile;
  roofGroup.add(tile);
}

for (let row = 0; row < ROWS_PER_SLOPE; row += 1) {
  for (let col = 0; col < TILES_PER_ROW; col += 1) {
    buildTile(row * TILES_PER_ROW + col, 1, row, col);
  }
}
for (let row = 0; row < ROWS_PER_SLOPE; row += 1) {
  for (let col = 0; col < TILES_PER_ROW; col += 1) {
    buildTile(96 + row * TILES_PER_ROW + col, -1, row, col);
  }
}

const tileTitle = document.querySelector('#tile-title');
const tileDetail = document.querySelector('#tile-detail');
let selectedId = null;
let hitPoint = null;
let selectedTile = null;
const highlightMaterial = tileMaterial.clone();
highlightMaterial.emissive.copy(new THREE.Color(0x2266ff));
highlightMaterial.emissiveIntensity = 0.85;

function updateInspector() {
  if (selectedId === null) {
    tileTitle.textContent = 'No tile selected';
    tileDetail.textContent = 'Click a tile on the roof to inspect it.';
    return;
  }
  const { slopeSide, row, col } = tiles[selectedId].userData;
  tileTitle.textContent = `Tile #${selectedId}`;
  tileDetail.textContent =
    `${slopeSide > 0 ? '+Z' : '-Z'} slope · row ${row + 1}, column ${col + 1}`;
}

function selectTile(id) {
  if (selectedTile) {
    selectedTile.material = tileMaterial;
    selectedTile = null;
  }
  selectedId = id;
  if (id !== null) {
    selectedTile = tiles[id];
    selectedTile.material = highlightMaterial;
  }
  updateInspector();
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  pointerDown = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener('pointerup', (event) => {
  if (event.button !== 0 || !pointerDown) return;
  const distance = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  pointerDown = null;
  if (distance > 5) return;

  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(tiles, false)[0];
  selectTile(hit ? hit.object.userData.tileId : null);
  hitPoint = hit
    ? hit.point.toArray().map((value) => Math.round(value * 1000) / 1000)
    : null;
});

window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && !event.repeat) {
    selectTile(null);
    hitPoint = null;
  }
});

window.log_stat = () => JSON.stringify({
  selectedId,
  hitPoint,
  tileCount: tiles.length
});

window.goto_tile = (id) => {
  if (!Number.isInteger(id) || id < 0 || id >= TILE_COUNT) return false;
  selectTile(id);
  hitPoint = null;
  return true;
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

window.__roofReady = true;
