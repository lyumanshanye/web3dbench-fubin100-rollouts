import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const TARGET_HEIGHT = 2.0;
const TABLE_W = 1.6;
const TABLE_D = 1.0;
const TABLE_H = 0.08;
const TABLE_TOP_Y = 0.9;
const SPINDLE_RADIUS = 0.05;
const SPINDLE_HEIGHT = 0.6;
const SPINDLE_TIP_Y = 1.4;
const SPINDLE_DROP = 0.5;
const TABLE_DROP = 0.2;

const canvas = document.querySelector('#scene');
const statusEl = document.querySelector('#model-status');
const slider = document.querySelector('#lowering');
const output = document.querySelector('#lowering-output');
const spindleReadout = document.querySelector('#spindle-y');
const tableReadout = document.querySelector('#table-y');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x111413, 0.055);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.01, 100);
camera.position.set(3, 2.5, 3);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.5;
controls.maxDistance = 14;
controls.maxPolarAngle = Math.PI * 0.485;
controls.enablePan = false;
controls.update();

scene.add(new THREE.HemisphereLight(0xf3e4c7, 0x202a22, 1.35));
const key = new THREE.DirectionalLight(0xffe1b0, 3.1);
key.position.set(3.5, 6, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -3;
key.shadow.camera.right = 3;
key.shadow.camera.top = 4;
key.shadow.camera.bottom = -2;
key.shadow.camera.near = 0.1;
key.shadow.camera.far = 15;
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.015;
scene.add(key);
const rim = new THREE.DirectionalLight(0x7393a7, 1.6);
rim.position.set(-4, 2.5, -3);
scene.add(rim);

const rig = new THREE.Group();
rig.name = 'rig';
scene.add(rig);


const modelPivot = new THREE.Group();
modelPivot.name = 'normalized-drill-press';
const modelSpin = new THREE.Group();
modelPivot.add(modelSpin);
rig.add(modelPivot);

const table = createTable();
rig.add(table);

const spindle = createSpindle();
rig.add(spindle);

function normalizedTolerances() {
  return { position: 1e-3, scale: 1e-3 };
}

const state = {
  scaleFactor: 1,
  originalBbox: { min: [0, 0, 0], max: [0, 0, 0] },
  normalizedBbox: { min: [0, 0, 0], max: [0, 0, 0] },
  sourceLongestAxis: 'y',
  rotationApplied: false
};

function axisVector(size) {
  return ['x', 'y', 'z'].reduce((best, axis) => size[axis] > size[best] ? axis : best, 'x');
}

function rotationForAxis(axis) {
  if (axis === 'x') return new THREE.Euler(0, 0, -Math.PI / 2);
  if (axis === 'z') return new THREE.Euler(Math.PI / 2, 0, 0);
  return new THREE.Euler(0, 0, 0);
}

// Box3.setFromObject relies on cached geometry bounds in some FBX scenes.
// Transform every vertex explicitly so the measurement is independent of that cache.
function measureBox(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const vertex = new THREE.Vector3();
  object.traverse((child) => {
    if (!child.isMesh || !child.geometry?.attributes?.position) return;
    const position = child.geometry.attributes.position;
    const rest = child.matrixWorld.clone();
    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(rest);
      box.expandByPoint(vertex);
    }
  });
  return box;
}

function boxRecord(box) {
  const record = {
    min: box.min.toArray(),
    max: box.max.toArray(),
    size: box.getSize(new THREE.Vector3()).toArray()
  };
  if (box.isEmpty()) throw new Error('Model geometry is empty');
  return record;
}

function createTable() {
  const group = new THREE.Group();
  group.name = 'worktable';
  group.position.set(0, TABLE_TOP_Y - TABLE_H / 2, 0);

  const topMaterial = new THREE.MeshStandardMaterial({
    color: 0x70563a, roughness: 0.78, metalness: 0.04
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W, TABLE_H, TABLE_D), topMaterial);
  top.name = 'table-top';
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: 0x332a21, roughness: 0.6, metalness: 0.45
  });
  const railGeometry = new THREE.BoxGeometry(TABLE_W + 0.05, 0.035, 0.045);
  for (const z of [-TABLE_D / 2 + 0.012, TABLE_D / 2 - 0.012]) {
    const rail = new THREE.Mesh(railGeometry, edgeMaterial);
    rail.position.set(0, -TABLE_H / 2 - 0.005, z);
    rail.castShadow = true;
    group.add(rail);
  }

  const legGeometry = new THREE.BoxGeometry(0.075, TABLE_TOP_Y - TABLE_H, 0.075);
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x1d211e, roughness: 0.48, metalness: 0.72 });
  for (const x of [-0.68, 0.68]) {
    for (const z of [-0.4, 0.4]) {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      leg.position.set(x, -TABLE_H / 2 - legGeometry.parameters.height / 2, z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);
    }
  }

  group.userData.initialY = group.position.y;
  return group;
}

function createSpindle() {
  const group = new THREE.Group();
  group.name = 'spindle';
  // A cone tip gives the moving drill a readable point while the shaft
  // remains a 0.05-radius, 0.6-high cylinder.
  const shaftHeight = SPINDLE_HEIGHT - 0.08;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(SPINDLE_RADIUS, SPINDLE_RADIUS, shaftHeight, 28),
    new THREE.MeshStandardMaterial({ color: 0x9b9d95, roughness: 0.24, metalness: 0.92 })
  );
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(SPINDLE_RADIUS, 0.08, 28),
    new THREE.MeshStandardMaterial({ color: 0x777a74, roughness: 0.2, metalness: 0.96 })
  );
  tip.rotation.z = Math.PI;
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.073, 0.062, 0.07, 28),
    new THREE.MeshStandardMaterial({ color: 0xb49361, roughness: 0.3, metalness: 0.86 })
  );

  shaft.position.y = 0.08 + shaftHeight / 2;
  tip.position.y = 0.04;
  collar.position.y = SPINDLE_HEIGHT - 0.035;
  for (const part of [shaft, tip, collar]) {
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  }

  const bottom = new THREE.Object3D();
  bottom.name = 'spindle-tip';
  bottom.position.y = 0;
  group.add(bottom);
  group.userData.bottomMarker = bottom;
  group.userData.initialY = SPINDLE_TIP_Y;
  group.position.y = SPINDLE_TIP_Y;
  return group;
}

function applyMaterial(meshes, textures) {
  const material = new THREE.MeshStandardMaterial({
    name: 'drill-press-pbr',
    map: textures.diffuse,
    metalnessMap: textures.metalness,
    roughnessMap: textures.roughness,
    normalMap: textures.normal,
    normalScale: new THREE.Vector2(1, 1),
    metalness: 1,
    roughness: 1
  });
  for (const mesh of meshes) {
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
}

function classifyTexture(texture, isColor) {
  texture.flipY = false;
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

async function loadTextures() {
  const textureLoader = new THREE.TextureLoader();
  const exrLoader = new EXRLoader();
  const base = '/web3dbench-fubin100-rollouts/creation-6803fa756e1c/site/fixtures/textures/old_drill_press_';
  const [diffuse, metalness, normal, roughness] = await Promise.all([
    textureLoader.loadAsync(`${base}diff_1k.jpg`),
    exrLoader.loadAsync(`${base}metal_1k.exr`),
    exrLoader.loadAsync(`${base}nor_gl_1k.exr`),
    exrLoader.loadAsync(`${base}rough_1k.exr`)
  ]);
  return {
    diffuse: classifyTexture(diffuse, true),
    metalness: classifyTexture(metalness, false),
    normal: classifyTexture(normal, false),
    roughness: classifyTexture(roughness, false)
  };
}

function updateSlider() {
  const value = THREE.MathUtils.clamp(Number(slider.value), 0, 1);
  slider.value = String(value);
  spindle.position.y = SPINDLE_TIP_Y - SPINDLE_DROP * value;
  table.position.y = TABLE_TOP_Y - TABLE_DROP * value - TABLE_H / 2;
  output.textContent = `${Math.round(value * 100)}%`;
  slider.style.setProperty('--fill', `${value * 100}%`);
  spindleReadout.textContent = spindle.position.y.toFixed(3);
  tableReadout.textContent = (table.position.y + TABLE_H / 2).toFixed(3);
}

slider.addEventListener('input', updateSlider);

function spindleTipWorldY() {
  rig.updateMatrixWorld(true);
  return spindle.userData.bottomMarker.getWorldPosition(new THREE.Vector3()).y;
}

function tableTopWorldY() {
  rig.updateMatrixWorld(true);
  return table.position.y + TABLE_H / 2;
}

function currentSliderValue() {
  return THREE.MathUtils.clamp(Number(slider.value), 0, 1);
}

window.log_stat = function log_stat() {
  rig.updateMatrixWorld(true);
  const bounds = state.normalizedBbox;
  return {
    scaleFactor: state.scaleFactor,
    bboxHeight: bounds.max[1] - bounds.min[1],
    spindleTipY: spindleTipWorldY(),
    tableTopY: tableTopWorldY(),
    sliderValue: currentSliderValue(),
    bbox: bounds,
    sourceBBox: state.originalBbox,
    sourceLongestAxis: state.sourceLongestAxis,
    rotationApplied: state.rotationApplied
  };
};

function frameRig() {
  const bounds = new THREE.Box3().setFromObject(rig, true);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const radius = size.length() * 0.5;
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
  const aspectRadius = Math.max(size.y / 2, size.x / (2 * Math.tan(horizontalFov / 2)));
  const fitDistance = Math.max(
    aspectRadius / Math.sin(verticalFov / 2),
    radius / Math.sin(verticalFov / 2)
  ) * 1.08;
  const direction = new THREE.Vector3(3, 2.5, 3).sub(new THREE.Vector3(0, 1, 0)).normalize();
  camera.position.copy(center).addScaledVector(direction, fitDistance);
  controls.target.set(0, 1, 0);
  controls.minDistance = radius * 0.75;
  controls.maxDistance = fitDistance * 3;
  controls.update();
  return { bounds, center, size, fitDistance };
}

async function init() {
  try {
    const fbxManager = new THREE.LoadingManager();
    class EmbeddedTextureLoader extends THREE.TextureLoader {
      load(url, onLoad) {
        const texture = new THREE.Texture();
        queueMicrotask(() => onLoad?.(texture));
        return texture;
      }
    }
    fbxManager.addHandler(/\.(jpg|jpeg|png|exr)$/i, new EmbeddedTextureLoader(fbxManager));
    const fbxLoader = new FBXLoader(fbxManager);
    const [fbx, textures] = await Promise.all([
      fbxLoader.loadAsync('/web3dbench-fubin100-rollouts/creation-6803fa756e1c/site/fixtures/old_drill_press_1k.fbx'),
      loadTextures()
    ]);

    const meshes = [];
    fbx.traverse((child) => {
      if (child.isMesh) {
        meshes.push(child);
        if (child.geometry && !child.geometry.attributes.normal) child.geometry.computeVertexNormals();
      }
    });
    if (meshes.length === 0) throw new Error('FBX contains no meshes');
    applyMaterial(meshes, textures);

    fbx.updateMatrixWorld(true);
    const sourceBox = measureBox(fbx);
    const sourceSize = sourceBox.getSize(new THREE.Vector3());
    const longestAxis = axisVector(sourceSize);
    state.sourceLongestAxis = longestAxis;
    state.rotationApplied = longestAxis !== 'y';
    state.originalBbox = boxRecord(sourceBox);

    modelSpin.rotation.copy(rotationForAxis(longestAxis));
    modelSpin.add(fbx);
    modelSpin.updateMatrixWorld(true);

    const uprightBox = measureBox(modelSpin);
    const uprightSize = uprightBox.getSize(new THREE.Vector3());

    const scale = TARGET_HEIGHT / uprightSize.y;
    if (!Number.isFinite(scale) || scale <= 0) throw new Error('Invalid normalization scale');
    state.scaleFactor = scale;
    modelSpin.scale.setScalar(scale);
    modelSpin.updateMatrixWorld(true);

    const scaledBox = measureBox(modelSpin);
    modelPivot.position.set(
      -scaledBox.getCenter(new THREE.Vector3()).x,
      -scaledBox.getCenter(new THREE.Vector3()).y,
      -scaledBox.getCenter(new THREE.Vector3()).z
    );
    modelPivot.updateMatrixWorld(true);

    const normalizedBox = measureBox(modelPivot);
    const normalizedSize = normalizedBox.getSize(new THREE.Vector3());
    modelPivot.position.y += -normalizedBox.min.y;
    modelPivot.position.x -= normalizedBox.min.x + normalizedSize.x / 2;
    modelPivot.position.z -= normalizedBox.min.z + normalizedSize.z / 2;
    modelPivot.updateMatrixWorld(true);
    const finalBox = measureBox(modelPivot);
    const acceptedTolerances = normalizedTolerances();
    const finalCenter = finalBox.getCenter(new THREE.Vector3());
    if (Math.hypot(finalCenter.x, finalCenter.z) > acceptedTolerances.position) {
      throw new Error('Horizontal center normalization failed');
    }
    const normalizedRecord = boxRecord(finalBox);
    const height = finalBox.max.y - finalBox.min.y;
    if (Math.abs(height - TARGET_HEIGHT) > acceptedTolerances.position) {
      throw new Error(`Height normalization failed: ${height}`);
    }
    if (Math.abs(finalBox.min.y) > acceptedTolerances.position) throw new Error('Minimum Y is not at zero');
    state.normalizedBbox = normalizedRecord;

    table.position.y = TABLE_TOP_Y - TABLE_H / 2;
    spindle.position.y = SPINDLE_TIP_Y;
    updateSlider();

    const view = frameRig();
    const tableTop = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshStandardMaterial({ color: 0x232923, roughness: 0.95, metalness: 0.02 })
    );
    tableTop.rotation.x = -Math.PI / 2;
    tableTop.receiveShadow = true;
    scene.add(tableTop);

    statusEl.classList.add('ready');
    const axisLabel = longestAxis === 'y' ? 'Y axis measured' : `${longestAxis.toUpperCase()} axis remapped`;
    statusEl.innerHTML = '<span class="pulse"></span>Rig normalized · ' +
      `${meshes.length} mesh${meshes.length === 1 ? '' : 'es'} · ${axisLabel}`;
    window.__rigReady = true;
    window.__rigScene = { scene, camera, renderer, controls, rig, table, spindle, material: meshes[0].material };
    window.__rigMeshes = meshes;
    window.__rigView = { ...view, bounds: boxRecord(view.bounds) };
    canvas.focus();
  } catch (error) {
    console.error(error);
    window.__rigError = error.message;
    statusEl.classList.add('error');
    statusEl.innerHTML = `<span class="pulse"></span>Load failed: ${error.message}`;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

function animate() {
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

updateSlider();
init();
animate();
