// Meshing: turns the world's blocks into a few merged chunk meshes.
// Only faces that touch air are emitted, so the islands stay cheap to draw.

import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, CHUNK } from './config.js';
import { hash3 } from './random.js';

const FACE_SHADE = [1.0, 0.72, 0.86, 0.86, 0.94, 0.94];
const FACES = [
  { dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], color: 'top' },
  { dir: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], color: 'bottom' },
  { dir: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], color: 'side' },
  { dir: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], color: 'side' },
  { dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], color: 'side' },
  { dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], color: 'side' },
];

const tmpColor = new THREE.Color();

function faceColor(id, face, x, y, z) {
  const block = BLOCKS[id];
  if (!block) return '#ff00ff';
  const style = block[face] ?? block.side ?? '#888888';
  tmpColor.setStyle(style);
  const jitter = 0.9 + hash3(x, y, z) * 0.2;
  return [tmpColor.r * jitter, tmpColor.g * jitter, tmpColor.b * jitter];
}

export class ChunkMesher {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.meshes = new Map();
    this.pending = new Set();
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.builtThisFrame = 0;
  }

  rebuildAll() {
    this.meshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    });
    this.meshes.clear();
    this.pending.clear();
    const chunks = new Set();
    for (const key of this.world.blocks.keys()) {
      const [x, y, z] = key.split(',').map(Number);
      chunks.add(this.chunkKey(x, y, z));
    }
    for (const key of chunks) this.pending.add(key);
    // Build the whole world up front, in bounded slices.
    for (const key of [...this.pending]) this.build(key);
  }

  chunkKey(x, y, z) {
    return `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)},${Math.floor(z / CHUNK)}`;
  }

  markDirty(keys) {
    for (const key of keys) this.pending.add(key);
  }

  // Rebuild at most a couple of chunks per frame so edits stay smooth.
  flush(max = 3) {
    let count = 0;
    for (const key of this.pending) {
      this.build(key);
      this.pending.delete(key);
      count += 1;
      if (count >= max) break;
    }
    return count;
  }

  build(key) {
    const [cx, cy, cz] = key.split(',').map(Number);
    const ox = cx * CHUNK;
    const oy = cy * CHUNK;
    const oz = cz * CHUNK;
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    let vertex = 0;

    for (let x = ox; x < ox + CHUNK; x += 1) {
      for (let y = oy; y < oy + CHUNK; y += 1) {
        for (let z = oz; z < oz + CHUNK; z += 1) {
          const id = this.world.get(x, y, z);
          if (id === 0) continue;
          for (let f = 0; f < FACES.length; f += 1) {
            const face = FACES[f];
            const nx = x + face.dir[0];
            const ny = y + face.dir[1];
            const nz = z + face.dir[2];
            if (this.world.isSolid(nx, ny, nz)) continue;
            const [r, g, b] = faceColor(id, face.color, x, y, z);
            const shade = FACE_SHADE[f];
            for (const corner of face.corners) {
              positions.push(x + corner[0], y + corner[1], z + corner[2]);
              normals.push(face.dir[0], face.dir[1], face.dir[2]);
              colors.push(r * shade, g * shade, b * shade);
            }
            indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
            vertex += 4;
          }
        }
      }
    }

    let mesh = this.meshes.get(key);
    if (positions.length === 0) {
      if (mesh) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.meshes.delete(key);
      }
      return;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    } else {
      mesh = new THREE.Mesh(geometry, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `chunk ${key}`;
      this.scene.add(mesh);
      this.meshes.set(key, mesh);
    }
  }
}
