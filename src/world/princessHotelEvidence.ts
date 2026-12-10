/**
 * File: src/world/princessHotelEvidence.ts
 * Purpose: exact legacy hotel height/floor reconciliation and provisional interior eligibility.
 * Layer L2 reconstruction policy; immutable source record remains authoritative for footprint.
 * Depends on worldRegistryTypes.ts; consumers chunkBuildingBuilder.ts and tests/hotel-crossings.ts.
 * Public: resolvePrincessHotelEvidence. Units: WGS84 degrees, metres, storey count.
 * Invariants: exact ID, name, center, original height and absent explicit height evidence;
 * no inferred modification of newer measured/tagged dimensions. Deterministic; no IO.
 * Non-responsibilities: measured elevations, actual entrance/room plan, elevator implementation.
 * Evidence: TravelAge West/Business Travel News/Traveloka six floors; Expedia 160 rooms/elevator.
 * Main wing estimate 20.2 m; legacy footprint includes possible lower annexes, not surveyed.
 * Tests: tests/hotel-crossings.ts; knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: provisional massing/ground-floor pilot, not owner accepted.
 */
import type {NarcoBuilding} from './worldRegistryTypes.ts';
// Exact legacy ring; a future import that changes geometry must be re-reviewed.
const LEGACY_RING=[[17.506072,-88.187844],[17.505809,-88.187881],[17.505792,-88.187891],[17.505782,-88.187897],[17.505688,-88.187951],[17.505717,-88.188236],[17.505092,-88.188324],[17.505103,-88.188415],[17.50498,-88.188434],[17.504972,-88.18834],[17.504599,-88.188399],[17.504261,-88.188214],[17.504241,-88.188093],[17.504271,-88.188077],[17.504266,-88.188024],[17.504425,-88.187997],[17.504851,-88.187921],[17.505279,-88.187844],[17.505289,-88.187927],[17.505706,-88.18779],[17.505998,-88.187744],[17.506062,-88.187734],[17.506072,-88.187844]];
export const PRINCESS_HOTEL_ID='b_295732805';
export function resolvePrincessHotelEvidence(b:NarcoBuilding){
 if(b.id!==PRINCESS_HOTEL_ID||b.name!=='Ramada by Wyndham Princess'||b.kind!=='hotel'||b.height!==7||
 b.heightEvidence?.source==='osm_height'||b.heightEvidence?.source==='osm_levels_estimate'||
 b.center[0]!==17.505232||b.center[1]!==-88.188036||JSON.stringify(b.footprint)!==JSON.stringify(LEGACY_RING))return null;
 // Floor count is sourced; total height is an explicit engineering estimate.
 return {levels:6,heightM:20.2,reportedRooms:160,reportedElevator:true,
 note:' · six reported hotel floors; 20.2 m provisional massing, annex heights unverified; ground-floor shell provisional, no verified room layout or elevator'};
}
