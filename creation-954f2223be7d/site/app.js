import * as THREE from 'three';

const canvas = document.querySelector('#stage');
const readout = document.querySelector('#drawn');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.setScissorTest(true);

const slots = [...document.querySelectorAll('[data-diagram]')];
const geometries = {
  cube: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.8, 4, 2),
  cone: new THREE.ConeGeometry(0.65, 1.3, 32)
};
const materials = {
  cube: new THREE.MeshBasicMaterial({ color: 0xff4d5e }),
  sphere: new THREE.MeshBasicMaterial({ color: 0x4b8dff }),
  cone: new THREE.MeshBasicMaterial({ color: 0x52dc93 })
};
const keyLight = new THREE.DirectionalLight(0xffffff, 3.5);
keyLight.position.set(-1, 2, 4);
const fillLight = new THREE.DirectionalLight(0xc6d6ff, 2.5);
fillLight.position.set(2, 0, 1);

const diagrams = slots.map((element) => {
  const name = element.dataset.diagram;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 5);
  const mesh = new THREE.Mesh(geometries[name], materials[name]);

  camera.position.set(0, 1, 2);
  camera.lookAt(0, 0, 0);
  scene.add(mesh, keyLight, fillLight);
  element.dataset.ready = 'true';

  return {
    name,
    element,
    scene,
    camera,
    mesh,
    drawn: false,
    rotation: 0
  };
});

let drawnCount = 0;

function render(time) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelWidth = Math.floor(width * renderer.getPixelRatio());
  const pixelHeight = Math.floor(height * renderer.getPixelRatio());

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    renderer.setSize(width, height, false);
  }

  renderer.setScissor(0, 0, width, height);
  renderer.setViewport(0, 0, width, height);
  renderer.clear();

  drawnCount = 0;

  for (const diagram of diagrams) {
    diagram.rotation = (time / 1000) * 0.1;
    diagram.mesh.rotation.y = diagram.rotation;
    diagram.drawn = false;

    const rect = diagram.element.getBoundingClientRect();
    if (
      rect.bottom <= 0 ||
      rect.top >= height ||
      rect.right <= 0 ||
      rect.left >= width ||
      rect.width === 0 ||
      rect.height === 0
    ) {
      continue;
    }

    const viewportX = rect.left;
    const viewportY = height - rect.bottom;
    const viewportWidth = rect.width;
    const viewportHeight = rect.height;

    diagram.camera.aspect = viewportWidth / viewportHeight;
    diagram.camera.updateProjectionMatrix();

    renderer.setScissor(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.setViewport(viewportX, viewportY, viewportWidth, viewportHeight);
    renderer.render(diagram.scene, diagram.camera);

    diagram.drawn = true;
    drawnCount += 1;
  }

  readout.textContent = `${drawnCount} / ${diagrams.length}`;
}

renderer.setAnimationLoop(render);

window.log_stat = () => ({
  drawn: drawnCount,
  diagrams: diagrams.map(({ name, rotation, drawn }) => ({
    name,
    rotation,
    drawn
  }))
});
