/**
 * File: src/planet/sceneSimulation.ts — exclusive per-frame control and camera integration.
 * L3 orchestration, not player/vehicle physics, source acquisition, rendering or HUD.
 * Owns no persistent state; the injected controllers/clock/origin own simulation state;
 * mutates the caller-owned camera pose and ECEF/geodetic scratch records in place.
 * Depends on ../character/{characterController,fixedStepClock}.ts, ../dev/freeFlightController.ts,
 * ../vehicle/dumpTruckController.ts, ../geodesy/{floatingOrigin,wgs84}.ts,
 * ../geospatial/geospatialPipeline.ts, ../types.ts, three.
 * Consumer: earthSceneScript.ts. Exports advanceSceneSimulation and frame contract.
 * Units: seconds, metres ECEF/local, geodetic degrees. Exclusive title/flight/truck/player
 * branches preserve existing pause/map/XR rules and exact origin delta.
 * Exceptions propagate; no whole-frame rollback or browser acceptance claimed.
 * Tests: tests/scene-simulation-routing.ts, tests/scene-world-presentation.ts;
 * knowledge gameplay.md, quality-register.md, CHANGELOG R94. Candidate.
 */
import type {PerspectiveCamera} from 'three';
import type {CharacterController} from '../character/characterController.ts';
import type {FixedStepClock} from '../character/fixedStepClock.ts';
import type {FreeFlightController} from '../dev/freeFlightController.ts';
import type {DumpTruckController} from '../vehicle/dumpTruckController.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {ecefToGeodetic} from '../geodesy/wgs84.ts';
import type {AppMode,EcefVec3,GeodeticCoord} from '../types.ts';
interface SimulationDependencies {
 clock:FixedStepClock;origin:FloatingOrigin;
 flight:Pick<FreeFlightController,'isActive'|'update'|'positionEcef'|'geodetic'>;
 truck:Pick<DumpTruckController,'isDriving'|'update'>;
 character:Pick<CharacterController,'positionEcef'|'geodetic'|'rig'|'update'|'updateCamera'|'shiftLocalCamera'>;
 pipeline:Pick<GeospatialPipeline,'samplePhysicalTerrain'>;
}
export interface SceneSimulationFrame {
 rawDt:number;dt:number;camera:PerspectiveCamera;appMode:AppMode;
 fullMapOpen:boolean;drawerOpen:boolean;xrActive:boolean;
 cameraEcef:EcefVec3;cameraGeo:GeodeticCoord;
 updateTitleCamera:(camera:PerspectiveCamera)=>void;
}
/** Integrate only the active control owner, then publish its camera reference. */
export function advanceSceneSimulation(systems:SimulationDependencies,frame:SceneSimulationFrame):void{
 const {clock,origin,flight,truck,character,pipeline}=systems;
 const {camera,rawDt,dt}=frame;
    if (frame.appMode === 'title') {
      clock.resetPending();
      frame.updateTitleCamera(camera);
    } else if (flight.isActive()) {
      clock.resetPending();
      if (!frame.fullMapOpen) {
        flight.update(dt, origin, camera, (lat, lon) =>
          pipeline.samplePhysicalTerrain(lat, lon),
        );
      }
      origin.updateFromFocus(flight.positionEcef);
      origin.ecefToLocal(flight.positionEcef, camera.position);
      Object.assign(frame.cameraEcef, flight.positionEcef);
      Object.assign(frame.cameraGeo, flight.geodetic);
      origin.ecefToLocal(character.positionEcef, character.rig.position);
    } else if(truck.isDriving()){
      // Vehicle owns fixed-step movement and camera while occupied; parked player
      // does not run a second physics integration or recenter the world.
      clock.resetPending();
      truck.update(rawDt,frame.appMode==='playing'&&!frame.fullMapOpen&&!frame.drawerOpen,origin,camera);
      origin.localToEcef(camera.position,frame.cameraEcef);
      ecefToGeodetic(frame.cameraEcef.x,frame.cameraEcef.y,frame.cameraEcef.z,frame.cameraGeo);
    } else {
      const controlCam = !frame.xrActive;
      const prevOx = origin.originEcef.x;
      const prevOy = origin.originEcef.y;
      const prevOz = origin.originEcef.z;

      // Fixed physics steps consume the held input; camera updates once per frame.
      const steps = frame.appMode === 'playing' && !frame.fullMapOpen ? clock.advance(rawDt) : 0;
      if (frame.appMode !== 'playing' || frame.fullMapOpen) clock.resetPending();
      for (let step = 0; step < steps; step++) {
        character.update(clock.stepSeconds, origin, camera, false);
      }
      if (controlCam) character.updateCamera(dt, origin, camera);

      if (origin.updateFromFocus(character.positionEcef)) {
        // Shift camera & rig immediately by the exact inverse origin delta to preserve the local camera position across rebasing.
        const dx = prevOx - origin.originEcef.x;
        const dy = prevOy - origin.originEcef.y;
        const dz = prevOz - origin.originEcef.z;
        character.shiftLocalCamera(dx, dy, dz);
        if (controlCam) {
          camera.position.x += dx;
          camera.position.y += dy;
          camera.position.z += dz;
        }
      }
      origin.ecefToLocal(character.positionEcef, character.rig.position);
      if (controlCam) {
        origin.localToEcef(camera.position, frame.cameraEcef);
        ecefToGeodetic(
          frame.cameraEcef.x,
          frame.cameraEcef.y,
          frame.cameraEcef.z,
          frame.cameraGeo,
        );
      } else {
        Object.assign(frame.cameraEcef, character.positionEcef);
        Object.assign(frame.cameraGeo, character.geodetic);
      }
    }
}
