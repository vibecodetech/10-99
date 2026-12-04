/**
 * File: src/planet/chunkGeometryUtils.ts — Three.js conversion and compatibility API.
 * Purpose: convert caller-owned numeric L3 mesh arrays to BufferGeometry.
 * Responsibilities: position/normal/UV/RGB attributes and bounding sphere;
 * preserve prior numeric primitive exports. Non-responsibilities: numeric shape
 * algorithms, source or terrain ownership, scene attachment, physics or IO.
 * Dependencies: three, src/planet/meshPrimitiveBuffers.ts (numeric exports).
 * Consumers: chunkBuildingBuilder.ts, chunkRoadBuilder.ts, chunkChannelGeometry.ts,
 * other legacy geometry builders and tests (see generated-file-map.md).
 * Public: toBufferGeometry, toColoredBufferGeometry and unchanged primitive API.
 * Units: local metres and dimensionless UV/RGB. Deterministic conversion;
 * caller owns returned geometry disposal. Empty positions return null.
 * R40: numeric primitives moved unchanged to meshPrimitiveBuffers.ts so physical
 * geometry and collision tests do not require an unrelated renderer import.
 * Tests: tests/building-openings.ts, road-surface-parity.ts and R40 entry suites.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/consolidated-repair-working.md;
 * CHANGELOG.md. R40 candidate; full renderer validation pending.
 */
import * as THREE from 'three';
import type {PosNormUvBuf,PosNormUvColBuf} from './meshPrimitiveBuffers.ts';
export * from './meshPrimitiveBuffers.ts';

export function toBufferGeometry(buf: PosNormUvBuf): THREE.BufferGeometry | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

export function toColoredBufferGeometry(
  buf: PosNormUvColBuf
): THREE.BufferGeometry | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.computeBoundingSphere();
  return geo;
}

