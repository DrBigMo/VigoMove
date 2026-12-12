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
      scene.traverse((node) => {
        if (!node.isMesh) return;
        // Blender keeps the model's leading spaces in some names, and a structure exported
        // as several primitives keeps its name with a suffix
        const name = node.name.trim();
        const part = parts.get(name)
          || { id: name, name: name.replace(/_\d+$/, ''), system };
        node.material = materialFor(part.system, part.id);
        node.userData.part = part;
        node.userData.material = node.material;
        node.userData.box = new THREE.Box3().setFromObject(node);
        meshes.push(node);
      });
      scenes.push(scene);
    }
    onSystem(system, scenes, meshes);
  }
  return atlas;
}
