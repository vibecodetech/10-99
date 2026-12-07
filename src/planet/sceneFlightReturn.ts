/**
 * File: src/planet/sceneFlightReturn.ts — restore parked player ownership.
 * L3 mode handoff; owns no persistent state, input, simulation, UI or source IO.
 * Depends on ../dev/freeFlightController.ts, ../character/characterController.ts,
 * ../geodesy/floatingOrigin.ts and injected destination preparation (SpawnPreparation).
 * Consumer: earthSceneScript.ts. Exports restoreParkedActor.
 * WGS84 degrees, positive-up metres and ECEF metres. Await the generation-safe
 * destination lease, then claim its current authorization before publishing player
 * control. R103 rechecks after synchronous prop restoration. Cancellation/failure does
 * not enable player physics. No respawn, teleport or player position mutation.
 * Exceptions from synchronous restoration propagate to the scene error handler.
 * Tests: tests/scene-flight-return.ts, tests/spawn-preparation.ts;
 * knowledge gameplay.md, persistence.md, planetary-continuity.md; CHANGELOG R95.
 * R104: claim constructs and restores props in one synchronous boundary;
 * a rejected parked-pose handoff discards the unclaimed lease.
 * Status: uncommitted, CPU contract validation only.
 */
import type {FreeFlightController} from '../dev/freeFlightController.ts';
import type {CharacterController} from '../character/characterController.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {SpawnAuthorization} from './spawnPreparation.ts';
interface ReturnDependencies {
  flight:Pick<FreeFlightController,'isActive'|'setActive'>;
  actor:Pick<CharacterController,'geodetic'|'positionEcef'|'setEnabled'>;
  origin:FloatingOrigin;
  prepare:(latDeg:number,lonDeg:number)=>Promise<SpawnAuthorization|null>;
  restoreProps:()=>void;
  shouldEnableActor:()=>boolean;
}

/** Wait for the existing destination gate; only then switch the control owner. */
export async function restoreParkedActor(systems:ReturnDependencies):Promise<boolean>{
  const {flight,actor,origin,prepare,restoreProps,shouldEnableActor}=systems;
  if(!flight.isActive())return false;
  const parked={...actor.geodetic};
  const authorization=await prepare(parked.latDeg,parked.lonDeg);
  if(!authorization?.isCurrent())return false;
  // The source gate cancels superseded destinations. Also reject if the parked
  // pose changed outside that gate or the flight mode was already relinquished.
  if(!flight.isActive()||parked.latDeg!==actor.geodetic.latDeg||parked.lonDeg!==actor.geodetic.lonDeg||parked.altMeters!==actor.geodetic.altMeters){
    authorization.discard();return false;
  }
  // Parked collision must be restored before the first physical player step.
  // Render transforms are rebased by ordinary presentation on the next frame.
  // Restore props inside the synchronous construction claim, and sample input
  // eligibility after callbacks settle. Failure must not transfer control.
  let enabled=false;
  if(!authorization.claim(()=>{restoreProps();enabled=shouldEnableActor();}))return false;
  origin.setOrigin(actor.positionEcef);
  flight.setActive(false);
  actor.setEnabled(enabled);
  return true;
}
