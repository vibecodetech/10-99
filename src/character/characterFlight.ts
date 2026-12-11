/**
 * File: src/character/characterFlight.ts — altitude-adaptive player-flight velocity policy.
 * L3 gameplay physics; owns no position, input, camera, terrain, collision or persistence.
 * Dependencies: standard Math/Number only. Consumers: characterController.ts,
 * tests/character-flight.ts, tests/player-flight-altitude.ts.
 * Public FlightVelocity, PLAYER_FLIGHT, playerFlightVelocity; ENU m/s, clearance m,
 * fixed-step seconds. Explicit fictional exploration, not realistic human or orbital physics.
 * Preserve near-surface 12/24 m/s horizontal and 5 m/s vertical, then increase
 * continuously with clearance above the highest local support/bed/water stage.
 * Normal/boost per-axis limits 12000/24000 m/s (R178 owner-requested); clamp stale momentum when clearance
 * falls. Exponential response on admitted velocity; dt=0 leaves state untouched.
 * CharacterController retains WGS84 integration, collision and gravity on exit.
 * No developer camera, teleport, world scaling or collision bypass; no IO.
 * Finite input required; invalid values/overflow throw. Not continuous swept collision
 * or a performance guarantee; abrupt changes in terrain can still require caller recovery.
 * Knowledge: artifacts/r177-player-flight-audit.md, gameplay.md; CHANGELOG v0.1.140-alpha.
 * R178 owner cap update; tests/player-flight-altitude.ts; artifacts/r178-orbit-audit.md.
 * Status: candidate; hosted integration and owner acceptance separate.
 */
export type FlightVelocity={east:number;north:number;up:number};
export const PLAYER_FLIGHT={speed:12,boostSpeed:24,verticalSpeed:5,response:8,takeoffSpeed:5,
 clearanceThresholdM:15,clearanceGainPerSec:.5,maxSpeed:12000,maxBoostSpeed:24000} as const;

/** Limit horizontal magnitude without changing heading; normalize before scaling. */
function boundedHorizontal(east:number,north:number,limit:number):[number,number]{
 const magnitude=Math.hypot(east,north);
 if(!Number.isFinite(magnitude))throw new RangeError('Invalid player flight horizontal magnitude');
 return magnitude>limit?[east/magnitude*limit,north/magnitude*limit]:[east,north];
}

/** Scale both directions with local clearance, not absolute planetary altitude.
 * A descending actor uses the same curve and cannot retain stale space speed
 * after a lower-clearance sample. No movement is introduced without intent. */
export function playerFlightVelocity(current:FlightVelocity,east:number,north:number,vertical:number,boost:boolean,dt:number,clearanceM=0):FlightVelocity{
 if(![current.east,current.north,current.up,east,north,vertical,dt,clearanceM].every(Number.isFinite)||dt<0||dt>.25)
  throw new RangeError('Invalid player flight step');
 // A zero-duration step is an identity, not an implicit collision or brake event.
 if(dt===0)return {...current};
 const cap=boost?PLAYER_FLIGHT.maxBoostSpeed:PLAYER_FLIGHT.maxSpeed;
 const gain=Math.min(cap,Math.max(0,clearanceM-PLAYER_FLIGHT.clearanceThresholdM)*PLAYER_FLIGHT.clearanceGainPerSec*(boost?2:1));
 const speed=Math.min(cap,(boost?PLAYER_FLIGHT.boostSpeed:PLAYER_FLIGHT.speed)+gain);
 const verticalSpeed=Math.min(cap,PLAYER_FLIGHT.verticalSpeed+gain);
 const [wishEast,wishNorth]=boundedHorizontal(east,north,1);
 // Clamp inherited velocity before damping to keep descent and mode changes bounded.
 const [previousEast,previousNorth]=boundedHorizontal(current.east,current.north,speed);
 const clamp=(value:number,limit:number)=>Math.max(-limit,Math.min(limit,value));
 const alpha=-Math.expm1(-PLAYER_FLIGHT.response*dt);
 const toward=(a:number,b:number)=>a+(b-a)*alpha;
 const [nextEast,nextNorth]=boundedHorizontal(toward(previousEast,wishEast*speed),toward(previousNorth,wishNorth*speed),speed);
 return {east:nextEast,north:nextNorth,up:clamp(toward(clamp(current.up,verticalSpeed),clamp(vertical,1)*verticalSpeed),verticalSpeed)};
}
