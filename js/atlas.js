import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads the Z-Anatomy whole-body model (CC BY-SA 4.0, see ATTRIBUTION.md).
// index.json lists every exported structure with its body system, and the files each system is
// exported to: a large system is split over several .glb files of up to 18 MB.
// The .glb files are too large for this site's own hosting and its publisher rejects .bin files,
// so .github/workflows/model.yml commits them to the repository's model-data branch, which
// jsDelivr serves with CORS.

const MODEL_DIR = 'https://cdn.jsdelivr.net/gh/DrBigMo/VigoMove@model-data/';

// The skeleton and the muscles are what a first look needs, so they load first
const FIRST = ['skeletal', 'muscular'];

// Muscles overlap each other, so they are drawn with an outline that keeps them apart,
// and their surface takes a fibre texture, which needs UVs the source model does not have.
const OUTLINED = new Set(['muscular']);
const TEXTURED = new Set(['muscular']);
const FIBRE_ACROSS = 0.02;
const FIBRE_ALONG = 0.07;
const outlineMaterial = new THREE.MeshBasicMaterial({ color: 0x241713, side: THREE.BackSide });

// The fibre texture runs along its vertical axis, so each muscle is mapped with its own
// longest dimension as that axis: the fibres then run from one attachment towards the
// other, whatever direction the muscle lies in. The texture's other coordinate follows the
// muscle's second dimension, where the fibres lie side by side.
function addFibreUv(geometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const axes = ['x', 'y', 'z'].sort((a, b) => size[b] - size[a]);
  const along = axes[0];
  const across = axes[1];
  const position = geometry.attributes.position;
  const read = { x: 'getX', y: 'getY', z: 'getZ' };
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    uv[i * 2] = position[read[across]](i) / FIBRE_ACROSS;
    uv[i * 2 + 1] = position[read[along]](i) / FIBRE_ALONG;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function order(system) {
  const index = FIRST.indexOf(system);
  return index === -1 ? FIRST.length : index;
}

// The CDN answers 403 when it rate limits a connection, so a file is asked for up to three times
async function loadFile(loader, file) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await loader.loadAsync(MODEL_DIR + file);
    } catch (error) {
      if (attempt >= 3) throw new Error('Anatomy file could not be loaded. Please reload the page.');
      await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }
}

// Loads the model system by system, handing each one over as it arrives.
export async function loadAtlas(materialFor, onAtlas, onProgress, onSystem) {
  const response = await fetch(MODEL_DIR + 'index.json');
  if (!response.ok) throw new Error('Anatomy index could not be loaded.');
  const atlas = await response.json();
  onAtlas(atlas);

  const parts = new Map(atlas.parts.map((part) => [part.name, part]));
  const entries = Object.entries(atlas.systems);
  entries.sort((a, b) => order(a[0]) - order(b[0]));
  const total = entries.reduce((sum, [, info]) => sum + info.files.length, 0);
  const loader = new GLTFLoader();
  let done = 0;

  for (const [system, info] of entries) {
    const scenes = [];
    const meshes = [];
    for (const file of info.files) {
      const gltf = await loadFile(loader, file);
      onProgress(++done, total);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      // The meshes are collected first, because an outline added while walking the tree
      // would itself be walked, and its own outline, and so on
      const found = [];
      scene.traverse((node) => {
        if (node.isMesh) found.push(node);
      });
      for (const node of found) {
        // Blender keeps the model's leading spaces in some names, and a structure exported
        // as several primitives keeps its name with a suffix
        const name = node.name.trim();
        const part = parts.get(name)
          || { id: name, name: name.replace(/_\d+$/, ''), system };
        node.material = materialFor(part.system, part.id);
        node.userData.part = part;
        node.userData.material = node.material;
        node.userData.box = new THREE.Box3().setFromObject(node);
        if (TEXTURED.has(part.system)) addFibreUv(node.geometry);
        // A dark hull drawn slightly larger shows its back faces at the edges, which keeps
        // a muscle separate from the muscle it overlaps
        if (OUTLINED.has(part.system)) {
          const geometry = node.geometry;
          if (!geometry.boundingSphere) geometry.computeBoundingSphere();
          const radius = Math.max(geometry.boundingSphere.radius, 0.002);
          const grow = Math.min(1 + 0.0012 / radius, 1.06);
          const outline = new THREE.Mesh(geometry, outlineMaterial);
          outline.scale.setScalar(grow);
          outline.position.copy(geometry.boundingSphere.center).multiplyScalar(1 - grow);
          node.add(outline);
        }
        meshes.push(node);
      }
      scenes.push(scene);
    }
    onSystem(system, scenes, meshes);
  }
  return atlas;
}
