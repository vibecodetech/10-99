/**
 * NARCO System B — Biome Vegetation & Ground Detail Geometry Factory
 *
 * Purpose:
 *   Constructs reusable procedural Three.js BufferGeometries and tileable
 *   surface detail textures for instanced biome vegetation (coconut palms,
 *   broadleaf rainforest canopies, mountain conifers, coastal mangroves) and
 *   local micro-terrain surface detail.
 * Responsibilities:
 *   - Merge multi-part procedural foliage meshes into draw-call-efficient
 *     BufferGeometries for InstancedMesh rendering.
 *   - Generate deterministic neutral micro-noise ground detail texture.
 * Dependencies:
 *   - `three`, `../geospatial/noise.ts`.
 * Invariants:
 *   - All geometries are positioned with their base at `y = 0` for clean
 *     WGS84 terrain grounding.
 * Limitations:
 * File: src/planet/biomeGeometryFactory.ts; L3 shared reusable geometry and textures.
 * Consumer: chunkUrbanPropsBuilder.ts and biome vegetation renderer. Units: metres.
 * Tests: urban-detail-repair.ts; CHANGELOG.md (0.1.11-alpha). No surveyed trees.
 *   - Procedural foliage silhouettes; future phases can swap in photogrammetry
 *     or botanical LOD assets via the same factory interface.
 */

import * as THREE from 'three';

import {hash2D} from '../geospatial/noise.ts';

export function mergeBufferGeometries(
  geometries: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.getAttribute('position').count;
    totalIndices += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geometries) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    let norm = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (!norm) {
      g.computeVertexNormals();
      norm = g.getAttribute('normal') as THREE.BufferAttribute;
    }
    for (let i = 0; i < pos.count; i++) {
      const dst = (vOffset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
      normals[dst] = norm.getX(i);
      normals[dst + 1] = norm.getY(i);
      normals[dst + 2] = norm.getZ(i);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

export function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.11, 0.24, 7.2, 12, 14);
  geo.translate(0, 3.6, 0);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / 7.2;
    const bendX = Math.sin(t * Math.PI * 0.72) * 0.55;
    const bendZ = t * t * 0.28;
    const ring = 1.0 + Math.sin(t * Math.PI * 14.0) * 0.04;
    pos.setXYZ(i, pos.getX(i) * ring + bendX, y, pos.getZ(i) * ring + bendZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createPalmCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const topX = Math.sin(Math.PI * 0.72) * 0.55;
  const topY = 7.15;
  const topZ = 0.28;

  const hub = new THREE.SphereGeometry(0.32, 7, 6);
  hub.translate(topX, topY - 0.15, topZ);
  parts.push(hub);

  const frondSpecs = [
    {count: 5, pitchUp: 0.55, droop: 1.55, len: 3.1, width: 0.72, yOff: 0.08, phase: 0},
    {count: 4, pitchUp: 0.92, droop: 1.05, len: 2.35, width: 0.58, yOff: 0.22, phase: 0.52},
  ];
  for (const tier of frondSpecs) {
    for (let f = 0; f < tier.count; f++) {
      const angle = (f / tier.count) * Math.PI * 2 + tier.phase;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const segs = 10;
      const verts: number[] = [];
      const idxs: number[] = [];

      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const dist = u * tier.len;
        const archY = Math.sin(u * Math.PI * 0.68) * tier.pitchUp - u * u * tier.droop;
        const halfW = tier.width * Math.sin(Math.pow(u, 0.7) * Math.PI) * 0.5;
        const droopEdge = halfW * 0.28;

        const cx = topX + cosA * dist;
        const cy = topY + tier.yOff + archY;
        const cz = topZ + sinA * dist;
        const px = -sinA * halfW;
        const pz = cosA * halfW;

        verts.push(cx - px, cy - droopEdge, cz - pz);
        verts.push(cx, cy + 0.05, cz);
        verts.push(cx + px, cy - droopEdge, cz + pz);

        if (s < segs) {
          const row0 = s * 3;
          const row1 = (s + 1) * 3;
          idxs.push(row0, row1, row0 + 1, row0 + 1, row1, row1 + 1);
          idxs.push(row0 + 1, row1 + 1, row0 + 2, row0 + 2, row1 + 1, row1 + 2);
        }
      }

      const frond = new THREE.BufferGeometry();
      frond.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      frond.setIndex(idxs);
      frond.computeVertexNormals();
      parts.push(frond);
    }
  }
  return mergeBufferGeometries(parts);
}

export function createBroadleafCrownGeometry(detail:1|2=1): THREE.BufferGeometry {
  const lobes: Array<[number, number, number, number]> = [
    [0, 6.2, 0, 2.15],
    [1.35, 5.65, 0.65, 1.55],
    [-1.25, 5.8, -0.75, 1.6],
    [0.35, 5.45, -1.3, 1.45],
    [-0.55, 6.95, 0.85, 1.4],
  ];
  const parts = lobes.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, detail);
    // Small deterministic radial irregularity avoids a perfectly spherical crown.
    const p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
      const f=1+.09*Math.sin(px*7+py*4+pz*5)*Math.cos(pz*6-px*3);
      p.setXYZ(i,px*f,py*f,pz*f);
    }
    g.computeVertexNormals();
    g.scale(1.08, 0.86, 1.08);
    g.translate(x, y, z);
    return g;
  });
  return mergeBufferGeometries(parts);
}

export function createConiferCrownGeometry(): THREE.BufferGeometry {
  const tiers: Array<[number, number, number]> = [
    [2.2, 3.6, 3.4],
    [1.75, 3.2, 5.3],
    [1.25, 2.7, 7.0],
    [0.72, 2.1, 8.4],
  ];
  const parts = tiers.map(([r, h, y]) => {
    const g = new THREE.ConeGeometry(r, h, 7);
    g.translate(0, y, 0);
    return g;
  });
  return mergeBufferGeometries(parts);
}

export function createMangrovePropRootsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 6);
  trunk.translate(0, 1.5, 0);
  parts.push(trunk);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const root = new THREE.CylinderGeometry(0.05, 0.07, 2.0, 5);
    root.rotateZ(0.55);
    root.rotateY(ang);
    root.translate(Math.cos(ang) * 0.55, 0.72, Math.sin(ang) * 0.55);
    parts.push(root);
  }
  return mergeBufferGeometries(parts);
}

export function createGroundDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n1 = hash2D(x, y, 101);
        const n2 = hash2D(x >> 2, y >> 2, 211);
        const n3 = hash2D(x >> 4, y >> 4, 307);
        const v = Math.round(244 + (n1 * 0.35 + n2 * 0.4 + n3 * 0.25) * 11);
        const idx = (y * size + x) * 4;
        d[idx] = v;
        d[idx + 1] = Math.min(255, v + 1);
        d[idx + 2] = Math.max(240, v - 1);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 48);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
