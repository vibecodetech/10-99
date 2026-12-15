/**
 * R230 consumer chunkBridgeBuilder.ts. Tests tests/deck-grade-clip.ts and r230-audit.md.
 * File: src/planet/roadSurfaceAppearance.ts — evidence-based road finish policy.
 * L3 pure presentation selection; no geometry, friction, source mutation or IO.
 * Depends on worldRegistryTypes.ts; consumers chunkRoadBuilder.ts and
 * tests/road-surface-appearance.ts. Public isExplicitUnpavedRoad.
 * v0.1.49 roadSurfaceFinish recognizes explicit concrete as a separate finish.
 * Unitless source surface tags; deterministic. Explicit unpaved tags only;
 * unknown/compound surfaces preserve legacy behavior. No inference from class.
 * Non-responsibilities: surveying finish, weather, junction transitions,
 * independent pedestrian paths, traction or pavement thickness.
 * Tests road-surface-appearance.ts; knowledge world-reconstruction.md;
 * CHANGELOG v0.1.42-alpha. Visual acceptance pending.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
const unpaved=new Set(['unpaved','dirt','earth','ground','gravel','fine_gravel','compacted','sand','mud','clay','grass','grass_paver','pebblestone']);
/** Do not mistake an explicit rough surface for asphalt or infer missing tags. */
export function isExplicitUnpavedRoad(road:Pick<NarcoRoad,'surface'>):boolean{
 return unpaved.has(road.surface.trim().toLowerCase());
}

/** Preserve explicitly mapped concrete carriageways; ambiguous finishes retain the existing default. */
export function roadSurfaceFinish(road:Pick<NarcoRoad,'surface'>):'asphalt'|'concrete'|'unpaved'{
 const surface=road.surface.trim().toLowerCase();
 if(surface==='concrete'||surface==='concrete:plates'||surface==='concrete:lanes')return 'concrete';
 return isExplicitUnpavedRoad(road)?'unpaved':'asphalt';
}
