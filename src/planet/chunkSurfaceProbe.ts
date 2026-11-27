/**
 * Purpose: raycast final visible chunk meshes along the player's geodetic vertical.
 * Responsibilities: mesh selection, actual world transforms, ECEF altitude conversion.
 * Non-responsibilities: selecting physical support, region-wide coverage or source accuracy.
 * Invariants: no collision heights used as input; absent hits remain unknown.
 * Limitations: tagged walkable mesh categories and a 1.5 m local probe window.
 */
import * as THREE from 'three';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {geodeticToEcef, ecefToGeodetic} from '../geodesy/wgs84.ts';
import type {GeodeticCoord} from '../types.ts';

export function probeChunkSurface(groups: readonly THREE.Group[], coord: GeodeticCoord, origin: FloatingOrigin): number | null {
  const start = origin.ecefToLocal(geodeticToEcef(coord.latDeg, coord.lonDeg, coord.altMeters + 0.5));
  const end = origin.ecefToLocal(geodeticToEcef(coord.latDeg, coord.lonDeg, coord.altMeters - 1));
  const direction = end.clone().sub(start).normalize();
  const ray = new THREE.Raycaster(start, direction, 0, 1.5);
  const candidates: THREE.Mesh[] = [];
  for (const group of groups) {
    if (!group.visible) continue;
    group.updateWorldMatrix(true, true);
    for (const object of group.children) {
      if (object instanceof THREE.Mesh && object.visible && object.userData.walkableProbe === true) candidates.push(object);
    }
  }
  const up = direction.clone().negate();
  const normalMatrix = new THREE.Matrix3();
  const hit = ray.intersectObjects(candidates, false).find(h => {
    if (!h.face) return false;
    normalMatrix.getNormalMatrix(h.object.matrixWorld);
    return h.face.normal.clone().applyMatrix3(normalMatrix).normalize().dot(up) > 0.5;
  });
  if (!hit) return null;
  const ecef = origin.localToEcef(hit.point);
  return ecefToGeodetic(ecef.x, ecef.y, ecef.z).altMeters;
}
