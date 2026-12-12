import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAtlas } from './atlas.js';

// Systems of the Z-Anatomy model: Persian name, colour and description.
const SYSTEMS = {
  skeletal: { fa: 'اسکلت', color: 0xece7db, desc: 'استخوان‌ها چارچوب بدن را می‌سازند، از اندام‌ها محافظت می‌کنند و محل اتصال عضلات‌اند.' },
  muscular: { fa: 'عضلات', color: 0xbf837a, desc: 'عضلات با کشیدن نقاط اتصال خود حرکت ایجاد می‌کنند و وضعیت بدن را حفظ می‌کنند.' },
  cardiac: { fa: 'قلب', color: 0xb96760, desc: 'قلب پمپ چهار حفره‌ای است که خون را در گردش ریوی و بدنی به جریان می‌اندازد.' },
  sensory: { fa: 'اندام‌های حسی', color: 0xb0c8ce, desc: 'این ساختارها بینایی، شنوایی و تعادل را فراهم می‌کنند.' },
  arterial: { fa: 'شریان‌ها', color: 0xc05245, desc: 'شریان‌ها خون را از قلب به بافت‌ها یا ریه‌ها می‌برند.' },
  venous: { fa: 'سیاهرگ‌ها', color: 0x527c9f, desc: 'سیاهرگ‌ها خون را به سمت قلب بازمی‌گردانند.' },
  nervous: { fa: 'دستگاه عصبی', color: 0xd8b565, desc: 'مغز، نخاع و اعصاب، سیگنال‌های حسی و حرکتی را منتقل و پردازش می‌کنند.' },
  respiratory: { fa: 'تنفسی', color: 0xb98991, desc: 'راه‌های هوایی هوا را به ریه‌ها می‌رسانند و تبادل اکسیژن و دی‌اکسید کربن را ممکن می‌کنند.' },
  digestive: { fa: 'گوارشی', color: 0xb8916b, desc: 'دستگاه گوارش غذا را تجزیه، جذب و دفع می‌کند.' },
  urinary: { fa: 'ادراری', color: 0xb47961, desc: 'کلیه‌ها خون را پالایش می‌کنند و تعادل آب و الکترولیت‌ها را تنظیم می‌کنند.' },
  lymphatic: { fa: 'لنفاوی', color: 0x879f7c, desc: 'عروق و غدد لنفاوی مایع اضافی بافت‌ها را برمی‌گردانند و در ایمنی نقش دارند.' },
  endocrine: { fa: 'غدد درون‌ریز', color: 0xc5a09a, desc: 'غدد درون‌ریز هورمون‌هایی تولید می‌کنند که متابولیسم، رشد و پاسخ به استرس را تنظیم می‌کنند.' },
  reproductive: { fa: 'تناسلی', color: 0xbda098, desc: 'ساختارهای تناسلی مردانه در تولید و انتقال اسپرم و هورمون‌های جنسی نقش دارند.' },
  visceral: { fa: 'احشا', color: 0xa8998a, desc: 'ساختارهای داخلی قفسه سینه و شکم که در دسته‌های دیگر جای نمی‌گیرند.' },
  integumentary: { fa: 'پوشش بدن', color: 0xba9b7d, desc: 'پوست مرز محافظ بدن است و در حس و تنظیم دما نقش دارد.' },
  connective: { fa: 'بافت پیوندی', color: 0xaec3bb, desc: 'غضروف، رباط‌ها و سایر بافت‌های پیوندی ساختارها را نگه می‌دارند و بارهای مکانیکی را پخش می‌کنند.' },
};

// The body surface hides the inside of the model, so it starts hidden.
const DEFAULT_OFF = new Set(['integumentary']);
const MAX_RESULTS = 150;

const viewer = document.getElementById('viewer');
const statusEl = document.getElementById('status');
const layersEl = document.getElementById('layers');
const searchEl = document.getElementById('search');
const listEl = document.getElementById('list');
const infoEl = document.getElementById('info');
const infoName = document.getElementById('info-name');
const infoId = document.getElementById('info-id');
const infoSystem = document.getElementById('info-system');
const infoDesc = document.getElementById('info-desc');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewer.prepend(renderer.domElement);

const scene = new THREE.Scene();
// A dark stage, as an anatomy atlas is shown, so the body reads without a white glare
scene.background = new THREE.Color(0x14191d);
// A soft room environment shades the curved surfaces, so they read as anatomy and not as plastic
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 50);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3338, 0.6));
const keyLight = new THREE.DirectionalLight(0xfff4ea, 2.1);
keyLight.position.set(2, 3, 4);
const fillLight = new THREE.DirectionalLight(0xdfe9ff, 0.9);
fillLight.position.set(-3, 1, -2);
const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
rimLight.position.set(0, 1, -4);
scene.add(keyLight, fillLight, rimLight);

const root = new THREE.Group();
scene.add(root);

// Neighbouring structures get slightly different tones of their system's colour, so the
// boundary between two muscles stays readable instead of merging into one mass.
const SHADES = 10;

const materials = {};
for (const [id, system] of Object.entries(SYSTEMS)) {
  materials[id] = [];
  for (let i = 0; i < SHADES; i += 1) {
    const color = new THREE.Color(system.color);
    color.offsetHSL(0, 0, (i - (SHADES - 1) / 2) * 0.032);
    materials[id].push(new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      metalness: 0,
      envMapIntensity: 0.7,
      side: THREE.DoubleSide,
    }));
  }
}

// The muscles carry the fibres of a real histological photograph of muscle tissue
// (textures/muscle-fibres.jpg, CC BY-SA 3.0, credited in ATTRIBUTION.md). The photograph
// is H&E stained, so its magenta tones become a grey detail map: each structure keeps its
// own colour and the fibres show as light and shade. The photograph is turned a quarter
// around, so its fibres run along the texture's vertical axis, which the model maps along
// each muscle's own length.
new THREE.TextureLoader().load('textures/muscle-fibres.jpg', (photo) => {
  const canvas = document.createElement('canvas');
  canvas.width = photo.image.height;
  canvas.height = photo.image.width;
  const context = canvas.getContext('2d');
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(Math.PI / 2);
  context.drawImage(photo.image, -photo.image.width / 2, -photo.image.height / 2);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grey = (0.3 * pixels.data[i] + 0.59 * pixels.data[i + 1] + 0.11 * pixels.data[i + 2]) / 255;
    const value = Math.round(255 * (0.5 + 0.5 * grey));
    pixels.data[i] = value;
    pixels.data[i + 1] = value;
    pixels.data[i + 2] = value;
  }
  context.putImageData(pixels, 0, 0);

  const detail = new THREE.CanvasTexture(canvas);
  detail.wrapS = THREE.RepeatWrapping;
  detail.wrapT = THREE.RepeatWrapping;
  detail.colorSpace = THREE.SRGBColorSpace;
  detail.anisotropy = 4;
  for (const material of materials.muscular) {
    material.map = detail;
    material.bumpMap = detail;
    material.bumpScale = 0.0025;
    material.roughnessMap = detail;
    material.roughness = 0.55;
    material.needsUpdate = true;
  }
});
// A structure whose system the export could not name is still shown, in a neutral colour
const otherMaterial = new THREE.MeshStandardMaterial({ color: 0xa8998a, roughness: 0.62, side: THREE.DoubleSide });

function hash(text) {
  let value = 0;
  for (let i = 0; i < text.length; i += 1) {
    value = (value * 31 + text.charCodeAt(i)) % 1000003;
  }
  return value;
}

function materialFor(system, id) {
  const shades = materials[system];
  return shades ? shades[hash(id) % shades.length] : otherMaterial;
}
const highlight = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0x4a2f00, roughness: 0.45 });

let meshes = [];
let modelHeight = 1.8;
let homeTarget = new THREE.Vector3();
let homeOffset = new THREE.Vector3(0, 0, 4);
let selected = null;
let focus = null;
let homeSet = false;
const systemsOn = new Set(Object.keys(SYSTEMS).filter((id) => !DEFAULT_OFF.has(id)));
const layerInputs = {};

function applyVisibility() {
  for (const mesh of meshes) {
    mesh.visible = systemsOn.has(mesh.userData.part.system);
  }
}

function buildLayers(parts) {
  const counts = {};
  for (const p of parts) counts[p.system] = (counts[p.system] || 0) + 1;
  for (const id of Object.keys(SYSTEMS)) {
    if (!counts[id]) continue;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = systemsOn.has(id);
    input.addEventListener('change', () => {
      if (input.checked) systemsOn.add(id);
      else systemsOn.delete(id);
      applyVisibility();
    });
    const label = document.createElement('label');
    label.className = 'layer-toggle';
    label.append(input, `${SYSTEMS[id].fa} (${counts[id]})`);
    layersEl.append(label);
    layerInputs[id] = input;
  }

  renderList();
}

// The first system that arrives sets the home view, centred on the body.
function setHome(built) {
  const box = new THREE.Box3();
  for (const mesh of built) box.union(mesh.userData.box);
  modelHeight = box.max.y - box.min.y;
  homeTarget = box.getCenter(new THREE.Vector3());
  homeOffset = new THREE.Vector3(0, 0, modelHeight * 2.1);
  controls.target.copy(homeTarget);
  camera.position.copy(homeTarget).add(homeOffset);
  controls.minDistance = modelHeight * 0.1;
  controls.maxDistance = modelHeight * 6;
  controls.update();
}

function addSystem(scenes, built) {
  for (const scene of scenes) root.add(scene);
  meshes.push(...built);
  if (!homeSet && built.length) {
    setHome(built);
    homeSet = true;
  }
  applyVisibility();
}

// Search by the dataset's English names and ids
function renderList() {
  const query = searchEl.value.trim().toLowerCase();
  listEl.textContent = '';
  if (!query) {
    listEl.textContent = 'نام انگلیسی ساختار را وارد کنید، مثلاً biceps.';
    return;
  }

  let shown = 0;
  for (const mesh of meshes) {
    const p = mesh.userData.part;
    if (!p.name.toLowerCase().includes(query) && !p.id.toLowerCase().includes(query)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'item';
    button.dir = 'ltr';
    button.dataset.id = p.id;
    button.textContent = p.name;
    button.addEventListener('click', () => select(mesh));
    listEl.append(button);
    if (++shown >= MAX_RESULTS) break;
  }
  if (shown === 0) listEl.textContent = 'موردی پیدا نشد.';
}

function markActive(id) {
  for (const button of listEl.querySelectorAll('.item')) {
    button.classList.toggle('active', button.dataset.id === id);
  }
}

function showSystem(id) {
  if (layerInputs[id]) layerInputs[id].checked = true;
  if (systemsOn.has(id)) return;
  systemsOn.add(id);
  applyVisibility();
}

function flyTo(target, offset) {
  focus = { target: target.clone(), offset: offset.clone() };
}

function updateFocus() {
  if (!focus) return;
  const k = 0.1;
  const offset = camera.position.clone().sub(controls.target);
  controls.target.lerp(focus.target, k);
  offset.lerp(focus.offset, k);
  camera.position.copy(controls.target).add(offset);
  if (controls.target.distanceTo(focus.target) < 0.0005 && offset.distanceTo(focus.offset) < 0.0005) {
    focus = null;
  }
}

function select(mesh) {
  if (selected) selected.material = selected.userData.material;
  selected = mesh;
  markActive(mesh ? mesh.userData.part.id : null);
  if (!mesh) {
    infoEl.hidden = true;
    return;
  }

  const p = mesh.userData.part;
  showSystem(p.system);
  mesh.material = highlight;
  infoName.textContent = p.name;
  infoId.textContent = p.id;
  infoSystem.textContent = SYSTEMS[p.system] ? SYSTEMS[p.system].fa : p.system;
  infoDesc.textContent = SYSTEMS[p.system] ? SYSTEMS[p.system].desc : '';
  infoEl.hidden = false;

  const box = mesh.userData.box;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const distance = Math.max(modelHeight * 0.15, Math.max(size.x, size.y, size.z) * 3);
  const direction = camera.position.clone().sub(controls.target);
  if (direction.lengthSq() === 0) direction.set(0, 0, 1);
  flyTo(center, direction.normalize().multiplyScalar(distance));
}

// Picking: a tap (not a drag) on a visible structure selects it
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pressAt = null;

renderer.domElement.addEventListener('pointerdown', (event) => {
  pressAt = { x: event.clientX, y: event.clientY };
});

renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pressAt || Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > 6) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  // Hidden meshes still get hit-tested, so skip them here
  const hit = raycaster.intersectObjects(meshes, false).find((h) => h.object.visible);
  select(hit ? hit.object : null);
});

// Toolbar
document.getElementById('view-front').addEventListener('click', () => flyTo(homeTarget, homeOffset));
document.getElementById('view-back').addEventListener('click', () => flyTo(homeTarget, homeOffset.clone().negate()));
document.getElementById('view-reset').addEventListener('click', () => {
  select(null);
  flyTo(homeTarget, homeOffset);
});
// The muscles alone, for looking at one muscle without the skeleton in front of it
document.getElementById('view-muscles').addEventListener('click', () => {
  for (const id of Object.keys(SYSTEMS)) {
    const on = id === 'muscular';
    if (on) systemsOn.add(id);
    else systemsOn.delete(id);
    if (layerInputs[id]) layerInputs[id].checked = on;
  }
  applyVisibility();
  select(null);
  flyTo(homeTarget, homeOffset);
});
searchEl.addEventListener('input', renderList);

// Sizing and rendering loop
function resize() {
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop(() => {
  updateFocus();
  controls.update();
  renderer.render(scene, camera);
});

loadAtlas(
  materialFor,
  (atlas) => buildLayers(atlas.parts),
  (done, total) => { statusEl.textContent = `در حال بارگذاری مدل… ${done} از ${total}`; },
  (system, scenes, built) => addSystem(scenes, built),
)
  .then(() => {
    statusEl.textContent = 'برای چرخاندن بکشید، برای بزرگ‌نمایی چرخ موس یا دو انگشت را استفاده کنید و روی هر ساختار بزنید.';
  })
  .catch((error) => {
    statusEl.textContent = error.message;
  });
