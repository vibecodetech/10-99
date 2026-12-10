/**
 * File: src/character/cameraSurfaceFloor.ts — chase-camera endpoint clearance.
 * Pure presentation policy; no player movement, collision or water mutation.
 * Consumers: characterController.ts, tests/camera-clearance.ts.
 * Inputs/outputs: altitude metres in the game's sea-level datum, water flag,
 * submerged eye state. Dry players must not acquire an underwater chase view;
 * genuine diving is permitted. Terrain clearance is 0.38 m as previously used.
 * Depends on none. Deterministic; not a volume/sweep or bridge ceiling solver.
 * Knowledge: artifacts/dump-truck.md. Status: implemented, validation pending.
 */
export function cameraSurfaceFloor(ground:number,waterPresent:boolean,playerSubmerged:boolean,waterSurfaceElevM=0):number{
  // Dry chase camera stays above the local water plane rather than sea level.
  return Math.max(ground,waterPresent&&!playerSubmerged?waterSurfaceElevM:-Infinity)+0.38;
}
