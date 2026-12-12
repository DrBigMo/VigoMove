import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Loads the Z-Anatomy whole-body model (CC BY-SA 4.0, see ATTRIBUTION.md).
// index.json lists every exported structure with its body system, and the files each system is
// exported to: a large system is split over several .glb files of up to 18 MB.
// The .glb files are too large for this site's own hosting and its publisher rejects .bin files,
// so .github/workflows/model.yml commits them to the repository's model-data branch, which
// jsDelivr serves with CORS.

const MODEL_DIR = 'https://cdn.jsdelivr.net/gh/DrBigMo/VigoMove@model-data/';

// Returns the manifest, one scene per body system, and one mesh per structure.
export async function loadAtlas(materialFor, onProgress) {
  const response = await fetch(MODEL_DIR + 'index.json');
  if (!response.ok) throw new Error('Anatomy index could not be loaded.');
  const atlas = await response.json();

  const loader = new GLTFLoader();
  const entries = Object.entries(atlas.systems);
  const total = entries.reduce((sum, [, info]) => sum + info.files.length, 0);
  let done = 0;

  const loaded = await Promise.all(entries.flatMap(([system, info]) => info.files.map(async (file) => {
    const gltf = await loader.loadAsync(MODEL_DIR + file);
    onProgress(++done, total);
    return { system, scene: gltf.scene };
  })));

  const parts = new Map(atlas.parts.map((part) => [part.name, part]));
  const scenes = [];
  const meshes = [];
  for (const { system, scene } of loaded) {
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (!node.isMesh) return;
      // A structure exported as several primitives keeps its name with a suffix
      const part = parts.get(node.name)
        || { id: node.name, name: node.name.replace(/_\d+$/, ''), system };
      node.material = materialFor(part.system);
      node.userData.part = part;
      node.userData.box = new THREE.Box3().setFromObject(node);
      meshes.push(node);
    });
    scenes.push(scene);
  }
  return { atlas, scenes, meshes };
}
