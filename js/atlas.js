import * as THREE from 'three';

// Loads the BodyParts3D whole-body model (CC BY 4.0, see ATTRIBUTION.md).
// models/atlas.json lists every mesh (part) and the chunk that holds its data.
// Each chunk is a binary file; a part's positions, normals and indices are byte offsets into its chunk.
// The binary chunks are too large and not publishable from the project, so they are read from
// the public GitHub mirror of the same data (jsDelivr serves them with CORS).

const MODEL_DIR = 'models/';
const CHUNK_DIR = 'https://cdn.jsdelivr.net/gh/ashemag/human-atlas@main/public/models/';

async function loadChunk(chunk) {
  const response = await fetch(CHUNK_DIR + chunk.url.split('/').pop());
  if (!response.ok) throw new Error('Anatomy file could not be loaded.');
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength !== chunk.bytes) throw new Error('Anatomy file was incomplete. Please reload the page.');
  return buffer;
}

function geometryFor(part, buffer) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buffer, part.positions, part.vertexCount * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(buffer, part.normals, part.vertexCount * 3), 3, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(buffer, part.indices, part.indexCount), 1));
  return geometry;
}

// Returns the manifest and one mesh per part, in the same order as atlas.parts.
export async function loadAtlas(materialFor, onProgress) {
  const response = await fetch(MODEL_DIR + 'atlas.json');
  if (!response.ok) throw new Error('Anatomy index could not be loaded.');
  const atlas = await response.json();

  let done = 0;
  const buffers = await Promise.all(atlas.chunks.map(async (chunk) => {
    const buffer = await loadChunk(chunk);
    onProgress(++done, atlas.chunks.length);
    return buffer;
  }));

  const meshes = atlas.parts.map((part) => {
    const mesh = new THREE.Mesh(geometryFor(part, buffers[part.chunk]), materialFor(part.system));
    mesh.name = part.id;
    mesh.userData.part = part;
    return mesh;
  });
  return { atlas, meshes };
}
