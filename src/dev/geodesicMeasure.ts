import * as THREE from 'three';

import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  geodesicDistanceMeters,
  geodeticToEcef,
  greatCircleArcEcef,
} from '../geodesy/wgs84.ts';
import {EcefVec3, GeodeticCoord} from '../types.ts';

export interface GeodesicMeasurementState {
  pointA: GeodeticCoord | null;
  pointB: GeodeticCoord | null;
  surfaceDistanceMeters: number | null;
  chordDistanceMeters: number | null;
}

/**
 * Developer Real-World Distance Measurement Tool.
 * Places 3D markers on the WGS84 ellipsoid and draws a great-circle geodesic
 * arc between Point A and Point B, computing exact Vincenty surface distance.
 */
export class GeodesicMeasurer extends THREE.Group {
  private pointA: GeodeticCoord | null = null;
  private pointB: GeodeticCoord | null = null;
  private ecefA: EcefVec3 | null = null;
  private ecefB: EcefVec3 | null = null;
  private arcPointsEcef: EcefVec3[] = [];

  private readonly markerA: THREE.Mesh;
  private readonly markerB: THREE.Mesh;
  private readonly arcLine: THREE.Line;
  private readonly arcGeometry: THREE.BufferGeometry;

  constructor() {
    super();
    this.name = 'GeodesicDistanceMeasurer';

    const pinGeo = new THREE.SphereGeometry(1, 14, 10);
    this.markerA = new THREE.Mesh(
      pinGeo,
      new THREE.MeshBasicMaterial({color: 0xe5a93c, depthTest: false}),
    );
    this.markerA.visible = false;
    this.markerA.renderOrder = 10;

    this.markerB = new THREE.Mesh(
      pinGeo,
      new THREE.MeshBasicMaterial({color: 0x38bdf8, depthTest: false}),
    );
    this.markerB.visible = false;
    this.markerB.renderOrder = 10;

    this.arcGeometry = new THREE.BufferGeometry();
    this.arcLine = new THREE.Line(
      this.arcGeometry,
      new THREE.LineBasicMaterial({
        color: 0xf2bc57,
        depthTest: false,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.arcLine.visible = false;
    this.arcLine.frustumCulled = false;
    this.arcLine.renderOrder = 9;

    this.add(this.markerA, this.markerB, this.arcLine);
  }

  setPointA(coord: GeodeticCoord): GeodesicMeasurementState {
    this.pointA = {...coord};
    this.ecefA = geodeticToEcef(coord.latDeg, coord.lonDeg, coord.altMeters);
    this.markerA.visible = true;
    this.rebuildArc();
    return this.getState();
  }

  setPointB(coord: GeodeticCoord): GeodesicMeasurementState {
    this.pointB = {...coord};
    this.ecefB = geodeticToEcef(coord.latDeg, coord.lonDeg, coord.altMeters);
    this.markerB.visible = true;
    this.rebuildArc();
    return this.getState();
  }

  resetMeasurement(): GeodesicMeasurementState {
    this.pointA = null;
    this.pointB = null;
    this.ecefA = null;
    this.ecefB = null;
    this.arcPointsEcef = [];
    this.markerA.visible = false;
    this.markerB.visible = false;
    this.arcLine.visible = false;
    return this.getState();
  }

  private rebuildArc(): void {
    if (!this.pointA || !this.pointB) {
      this.arcPointsEcef = [];
      this.arcLine.visible = false;
      return;
    }
    this.arcPointsEcef = greatCircleArcEcef(this.pointA, this.pointB, 72);
    this.arcGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array(this.arcPointsEcef.length * 3),
        3,
      ),
    );
    this.arcLine.visible = true;
  }

  update(origin: FloatingOrigin, cameraEcef: EcefVec3): void {
    if (this.ecefA && this.markerA.visible) {
      origin.ecefToLocal(this.ecefA, this.markerA.position);
      const dist = Math.hypot(
        this.ecefA.x - cameraEcef.x,
        this.ecefA.y - cameraEcef.y,
        this.ecefA.z - cameraEcef.z,
      );
      this.markerA.scale.setScalar(Math.max(0.45, dist * 0.015));
    }
    if (this.ecefB && this.markerB.visible) {
      origin.ecefToLocal(this.ecefB, this.markerB.position);
      const dist = Math.hypot(
        this.ecefB.x - cameraEcef.x,
        this.ecefB.y - cameraEcef.y,
        this.ecefB.z - cameraEcef.z,
      );
      this.markerB.scale.setScalar(Math.max(0.45, dist * 0.015));
    }
    if (this.arcLine.visible && this.arcPointsEcef.length > 0) {
      const posAttr = this.arcGeometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      for (let i = 0; i < this.arcPointsEcef.length; i++) {
        const pt = this.arcPointsEcef[i];
        posAttr.setXYZ(
          i,
          pt.x - origin.originEcef.x,
          pt.y - origin.originEcef.y,
          pt.z - origin.originEcef.z,
        );
      }
      posAttr.needsUpdate = true;
    }
  }

  getState(): GeodesicMeasurementState {
    if (!this.pointA || !this.pointB || !this.ecefA || !this.ecefB) {
      return {
        pointA: this.pointA,
        pointB: this.pointB,
        surfaceDistanceMeters: null,
        chordDistanceMeters: null,
      };
    }
    const surfaceDistanceMeters = geodesicDistanceMeters(
      this.pointA,
      this.pointB,
    );
    const chordDistanceMeters = Math.hypot(
      this.ecefB.x - this.ecefA.x,
      this.ecefB.y - this.ecefA.y,
      this.ecefB.z - this.ecefA.z,
    );
    return {
      pointA: this.pointA,
      pointB: this.pointB,
      surfaceDistanceMeters,
      chordDistanceMeters,
    };
  }

  dispose(): void {
    this.markerA.geometry.dispose();
    (this.markerA.material as THREE.Material).dispose();
    (this.markerB.material as THREE.Material).dispose();
    this.arcGeometry.dispose();
    (this.arcLine.material as THREE.Material).dispose();
  }
}
