/**
 * File: src/character/characterCamera.ts — playable character view lifecycle.
 * Purpose: own chase/first-person camera pose, zoom, interpolation and clearance.
 * Responsibilities: camera-only view state, floating-origin rebase, local water
 * and registered obstacle clearance. Never mutates player pose, input or collision.
 * Layer: L3 presentation; this instance owns transient Three.js math objects.
 * Depends on constants.ts, geodesy/wgs84.ts, geodesy/floatingOrigin.ts,
 * world/legacyTerrainSupport.ts, cameraArm.ts, cameraSurfaceFloor.ts, types.ts,
 * geospatial/geospatialPipeline.ts, planet/worldCollisionSystem.ts and three.
 * Consumers: characterController.ts, tests/character-flight.ts,
 * tests/terrain-stage-eligibility.ts, tests/character-view-input.ts.
 * Public: CharacterCamera, CharacterCameraView, update/reset/zoom/shift.
 * Units: WGS84 degrees, ECEF/local metres, radians, seconds. Fixed inputs and
 * previous view state determine output; writes only caller's camera and own state.
 * Limits: sampled camera sweep, not complete render geometry or hydraulic model.
 * Invalid terrain stage rejects; caller manages runtime camera exception policy.
 * Knowledge: planetary-continuity.md, gameplay.md, quality-register.md;
 * R90 register and CHANGELOG.md. R178: track actor-relative chase arm in flight;
 * fast falling recovery bounds stale chase displacement. Tests character-flight.ts;
 * knowledge artifacts/r178-orbit-audit.md. Candidate; browser unverified.
 */
import * as THREE from 'three';
import {CHARACTER_CONSTANTS} from '../constants.ts';
import {ecefToGeodetic,geodeticToEcef} from '../geodesy/wgs84.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';
import type {CameraPerspective,EcefVec3,GeodeticCoord,LocomotionState} from '../types.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {clearCameraFraction} from './cameraArm.ts';
import {cameraSurfaceFloor} from './cameraSurfaceFloor.ts';

export interface CharacterCameraView{
  locomotion:LocomotionState;pitchRad:number;yawRad:number;
  enuQuat:THREE.Quaternion;perspective:CameraPerspective;rigPosition:THREE.Vector3;
  playerAltitude:number;isSubmerged:boolean;pipeline:GeospatialPipeline;
  collision?:WorldCollisionSystem;
}
export class CharacterCamera {
  private camDistance=CHARACTER_CONSTANTS.defaultCamDistance;
  private targetCamDistance=CHARACTER_CONSTANTS.defaultCamDistance;
  private readonly camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly camLocalQuat = new THREE.Quaternion();
  private readonly worldCamQuat = new THREE.Quaternion();
  private readonly localCamOffset = new THREE.Vector3();
  private readonly worldCamTarget = new THREE.Vector3();
  private readonly backVec = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly currentCamPos = new THREE.Vector3();
  private readonly camSweepPoint=new THREE.Vector3();
  private readonly camCheckEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly camCheckGeo: GeodeticCoord = {latDeg: 0, lonDeg: 0, altMeters: 0};
  private camInitialized = false;

  /** Discard stale chase interpolation after a spawn or perspective change. */
  reset():void{this.camInitialized=false;}

  /** Wheel sensitivity and distance limits are unchanged from the controller. */
  zoom(deltaY:number):void{
    this.targetCamDistance=THREE.MathUtils.clamp(this.targetCamDistance+deltaY*.004,
      CHARACTER_CONSTANTS.minCamDistance,CHARACTER_CONSTANTS.maxCamDistance);
  }

  /** Rebase only cached local presentation coordinates. */
  shift(dx:number,dy:number,dz:number):void{
    if(!this.camInitialized)return;
    this.currentCamPos.x+=dx;this.currentCamPos.y+=dy;this.currentCamPos.z+=dz;
    this.desiredCamPos.x+=dx;this.desiredCamPos.y+=dy;this.desiredCamPos.z+=dz;
  }

  /** Render-frame camera update, independent of the number of physics steps. */
  update(dt:number,origin:FloatingOrigin,camera:THREE.PerspectiveCamera,view:CharacterCameraView):void {
      this.camDistance = THREE.MathUtils.damp(
        this.camDistance,
        this.targetCamDistance,
        12,
        dt,
      );
      const eyeH =
        view.locomotion === 'crouch'
          ? CHARACTER_CONSTANTS.eyeHeightCrouching
          : CHARACTER_CONSTANTS.eyeHeightStanding;

      this.camEuler.set(view.pitchRad, view.yawRad, 0, 'YXZ');
      this.camLocalQuat.setFromEuler(this.camEuler);
      this.worldCamQuat.copy(view.enuQuat).multiply(this.camLocalQuat);

      if (view.perspective === 'first-person') {
        this.localCamOffset.set(0, eyeH, 0).applyQuaternion(view.enuQuat);
        camera.position.copy(view.rigPosition).add(this.localCamOffset);
        camera.quaternion.copy(this.worldCamQuat);
        // First-person does not own a valid damped chase-arm state.
        this.camInitialized = false;
      } else {
        // Third-person shoulder-height target + damped chase offset
        this.localCamOffset.set(0, eyeH * 0.9, 0).applyQuaternion(view.enuQuat);
        this.worldCamTarget.copy(view.rigPosition).add(this.localCamOffset);

        this.backVec
          .set(0, 0.25, this.camDistance)
          .applyQuaternion(this.worldCamQuat);
        this.desiredCamPos.copy(this.worldCamTarget).add(this.backVec);

        this.clampCameraEndpoint(this.desiredCamPos,origin,view);

        // Contract before damping, then check the damped position as well:
        // a previous-frame camera may lie behind a newly encountered wall.
        this.limitCameraArm(this.worldCamTarget,this.desiredCamPos,origin,view.collision);
        // Do not damp world translation of a high-speed flying body. At orbital
        // velocities even one frame of lag exceeds the entire chase arm. Zoom
        // remains damped; the collision-limited relative arm is still respected.
        if (!this.camInitialized || view.locomotion==='fly' ||
          (view.locomotion==='fall'&&this.currentCamPos.distanceTo(this.desiredCamPos)>this.camDistance)) {
          this.currentCamPos.copy(this.desiredCamPos);
          this.camInitialized = true;
        } else {
          const alpha = 1 - Math.exp(-16 * dt);
          this.currentCamPos.lerp(this.desiredCamPos, alpha);
        }
        // Damping can otherwise leave the camera below water after exiting a vehicle.
        this.clampCameraEndpoint(this.currentCamPos,origin,view);
        this.limitCameraArm(this.worldCamTarget,this.currentCamPos,origin,view.collision);
        camera.position.copy(this.currentCamPos);
        camera.quaternion.copy(this.worldCamQuat);
      }

      // Subtle dynamic FOV cue when sprinting
      const targetFov = view.locomotion === 'sprint' ? 68 : 62;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }
  }

  /** Clamp chase endpoint before obstacle contraction; never move the player. */
  private clampCameraEndpoint(point:THREE.Vector3,origin:FloatingOrigin,view:CharacterCameraView):void {
    origin.localToEcef(point,this.camCheckEcef);
    const geo=ecefToGeodetic(this.camCheckEcef.x,this.camCheckEcef.y,this.camCheckEcef.z,this.camCheckGeo);
    const sample=view.pipeline.sampleTerrain(geo.latDeg,geo.lonDeg,true);
    const ground=view.collision?.querySurface(geo.latDeg,geo.lonDeg,view.playerAltitude,sample.elevationMeters).elevM??sample.elevationMeters;
    const stage=terrainWaterStage(sample);
    const floor=cameraSurfaceFloor(ground,stage!==null,view.isSubmerged,stage??ground);
    if(geo.altMeters<floor){
      geodeticToEcef(geo.latDeg,geo.lonDeg,floor,this.camCheckEcef);
      origin.ecefToLocal(this.camCheckEcef,point);
    }
  }

  /** Camera-only sweep; does not change player collision or geodetic state. */
  private limitCameraArm(anchor:THREE.Vector3,end:THREE.Vector3,origin:FloatingOrigin,collision?:WorldCollisionSystem):void {
    if(!collision)return;
    const fraction=clearCameraFraction(anchor.distanceTo(end),t=>{
      this.camSweepPoint.copy(anchor).lerp(end,t);
      origin.localToEcef(this.camSweepPoint,this.camCheckEcef);
      const geo=ecefToGeodetic(this.camCheckEcef.x,this.camCheckEcef.y,this.camCheckEcef.z,this.camCheckGeo);
      return collision.isCameraObstructed(geo.latDeg,geo.lonDeg,geo.altMeters);
    });
    if(fraction<1)end.lerp(anchor,1-fraction);
  }

}
