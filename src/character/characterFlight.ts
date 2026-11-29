/**
 * File: src/character/characterFlight.ts — bounded player-flight velocity policy.
 * Gameplay physics; owns no character position, input, camera, world or persistence.
 * Depends on no modules; consumers characterController.ts, tests/character-flight.ts.
 * Public playerFlightVelocity; local ENU metres/second and fixed-step seconds.
 * Deterministic exponential acceleration, normal/boost speed, independent vertical
 * input, no drift command; disabled input supplies zero wish. Flight is an explicit
 * exploration mechanic, not realistic unaided human locomotion. CharacterController
 * retains gravity on exit, WGS84 integration, physical support and ceiling checks.
 * No developer camera, teleport, authority or collision bypass. Invalid inputs throw.
 * Knowledge gameplay.md/core-dependencies.md; CHANGELOG v0.1.54. Candidate.
 */
export type FlightVelocity={east:number;north:number;up:number};
export const PLAYER_FLIGHT={speed:12,boostSpeed:24,verticalSpeed:5,response:8,takeoffSpeed:5} as const;
/** Clamp direction magnitude and apply frame-rate-independent velocity damping. */
export function playerFlightVelocity(current:FlightVelocity,east:number,north:number,vertical:number,boost:boolean,dt:number):FlightVelocity{
 if(![current.east,current.north,current.up,east,north,vertical,dt].every(Number.isFinite)||dt<0||dt>.25)
  throw RangeError('Invalid player flight step');
 const norm=Math.max(1,Math.hypot(east,north)),speed=boost?PLAYER_FLIGHT.boostSpeed:PLAYER_FLIGHT.speed;
 const alpha=1-Math.exp(-PLAYER_FLIGHT.response*dt);
 const toward=(a:number,b:number)=>a+(b-a)*alpha;
 return {east:toward(current.east,east/norm*speed),north:toward(current.north,north/norm*speed),
  up:toward(current.up,Math.max(-1,Math.min(1,vertical))*PLAYER_FLIGHT.verticalSpeed)};
}
