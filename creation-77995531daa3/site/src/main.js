import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const app = document.querySelector('#app');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(18, 10, 18);
camera.lookAt(0, 2, 0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;

const materials = {
  deck: new THREE.MeshStandardMaterial({
    color: 0x3d3f40,
    roughness: 0.82,
    metalness: 0.08,
  }),
  rail: new THREE.MeshStandardMaterial({
    color: 0x8b8f8d,
    roughness: 0.45,
    metalness: 0.68,
  }),
  overpass: new THREE.MeshStandardMaterial({
    color: 0x888888,
    roughness: 0.62,
    metalness: 0.2,
  }),
  traffic: new THREE.MeshStandardMaterial({
    color: 0xffb22e,
    emissive: 0x5c2b00,
    roughness: 0.35,
  }),
};

const bridgeRoot = new THREE.Group();
bridgeRoot.name = 'bridgeRoot';
scene.add(bridgeRoot);

const deck = new THREE.Mesh(new THREE.BoxGeometry(40, 0.5, 8), materials.deck);
deck.name = 'deck';
deck.position.y = -0.25;
deck.receiveShadow = true;
bridgeRoot.add(deck);

const railGeometry = new THREE.BoxGeometry(40, 1.2, 0.2);
const railLeft = new THREE.Mesh(railGeometry, materials.rail);
railLeft.name = 'railLeft';
railLeft.position.set(0, 0.6, -3.9);
railLeft.castShadow = true;
railLeft.receiveShadow = true;
bridgeRoot.add(railLeft);

const railRight = new THREE.Mesh(railGeometry, materials.rail);
railRight.name = 'railRight';
railRight.position.set(0, 0.6, 3.9);
railRight.castShadow = true;
railRight.receiveShadow = true;
bridgeRoot.add(railRight);

const overpass = new THREE.Mesh(
  new THREE.BoxGeometry(6, 0.6, 12),
  materials.overpass
);
overpass.name = 'overpass';
overpass.position.y = 6;
overpass.castShadow = true;
overpass.receiveShadow = true;
scene.add(overpass);

const traffic = new THREE.Mesh(
  new THREE.SphereGeometry(0.4, 24, 16),
  materials.traffic
);
traffic.name = 'traffic';
traffic.castShadow = true;
traffic.position.set(-20, 0.4, 0);
scene.add(traffic);

const hemisphere = new THREE.HemisphereLight(0xdde8ee, 0x242018, 0.55);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
sun.position.set(-14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -28;
sun.shadow.camera.right = 28;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.camera.far = 70;
sun.shadow.bias = -0.0008;
scene.add(sun);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const DEFAULT_OVER_PASS_COLOR = 0x888888;
const HIGHLIGHT_OVER_PASS_COLOR = 0xff8800;
let overpassHighlighted = false;

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  if (raycaster.intersectObject(overpass, false).length > 0) {
    overpassHighlighted = !overpassHighlighted;
    overpass.material.color.setHex(
      overpassHighlighted ? HIGHLIGHT_OVER_PASS_COLOR : DEFAULT_OVER_PASS_COLOR
    );
  }
});

const TRAFFIC_MIN_X = -20;
const TRAFFIC_MAX_X = 20;
const TRAFFIC_TRIP_SECONDS = 4;

function trafficState(elapsed) {
  const phase = (elapsed % (TRAFFIC_TRIP_SECONDS * 2)) / TRAFFIC_TRIP_SECONDS;
  if (phase < 1) {
    return {
      x: TRAFFIC_MIN_X + (TRAFFIC_MAX_X - TRAFFIC_MIN_X) * phase,
      dir: 1,
    };
  }
  return {
    x: TRAFFIC_MAX_X - (TRAFFIC_MAX_X - TRAFFIC_MIN_X) * (phase - 1),
    dir: -1,
  };
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

const clock = new THREE.Clock(false);
let elapsed = 0;
let firstFrameRendered = false;

function updateTraffic(time) {
  const state = trafficState(time);
  traffic.position.x = state.x;
  return state;
}

window.log_stat = () => {
  const state = trafficState(elapsed);
  return JSON.stringify({
    t: round3(elapsed),
    trafficX: round3(traffic.position.x),
    trafficDir: state.dir,
  });
};

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

function animate() {
  requestAnimationFrame(animate);
  elapsed += clock.getDelta();
  updateTraffic(elapsed);
  controls.update();
  renderer.render(scene, camera);
}

updateTraffic(0);

const rgbeLoader = new RGBELoader();
rgbeLoader.load(
  '/web3dbench-fubin100-rollouts/creation-77995531daa3/site/fixtures/cedar_bridge_1k.hdr',
  (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = texture;
    scene.environment = texture;
    firstFrameRendered = true;
    renderer.render(scene, camera);
    clock.start();
    animate();
  },
  undefined,
  (error) => {
    console.error('Failed to load HDR environment:', error);
  }
);
