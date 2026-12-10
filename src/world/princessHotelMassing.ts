/**
 * File: src/world/princessHotelMassing.ts — exact archived hotel massing candidate.
 * L2 derived reconstruction policy; owns reviewed source snapshot match only.
 * Depends on princessHotelEvidence.ts, containedBuildingMassing.ts, worldRegistryTypes.ts.
 * Consumer chunkBuildingBuilder.ts; tests compound-building-massing.ts.
 * Public resolvePrincessHotelMassing. WGS84 footprint; heights are legacy
 * source estimates, NOT surveyed elevations or recovered OSM height tags.
 * Photos and official facility descriptions establish differentiated low/high
 * volumes, not exact vertical ownership. Both contained records must match
 * the archived source exactly; otherwise keep original unmodified path.
 * No deletion, source mutation, automatic adoption of other nested structures,
 * or room/floor plan inference. Deterministic, no runtime external calls.
 * Issue #1 MS03-02/06; knowledge world-reconstruction.md, CHANGELOG.md v0.1.23-alpha.
 * Status provisional inferred massing; owner acceptance pending.
 */
import type {NarcoBuilding} from './worldRegistryTypes.ts';
import {resolvePrincessHotelEvidence,PRINCESS_HOTEL_ID} from './princessHotelEvidence.ts';
import {strictlyContainsFootprint} from './containedBuildingMassing.ts';
const ARCHIVED_PARTS=[{"id":"b_553113444","name":"","kind":"yes","height":20.4,"roofShape":"","center":[17.505181,-88.187986],"footprint":[[17.504463,-88.188142],[17.504457,-88.188076],[17.504482,-88.188044],[17.504544,-88.188032],[17.504612,-88.188038],[17.504826,-88.188025],[17.504825,-88.187985],[17.504951,-88.18796],[17.505049,-88.187964],[17.505185,-88.18793],[17.505184,-88.187988],[17.505206,-88.18796],[17.505283,-88.187956],[17.505348,-88.18793],[17.505417,-88.187905],[17.505478,-88.187889],[17.505541,-88.187868],[17.505612,-88.187846],[17.505685,-88.187828],[17.505773,-88.187794],[17.505782,-88.187833],[17.505786,-88.187875],[17.505711,-88.187907],[17.505645,-88.187925],[17.505582,-88.187946],[17.50551,-88.187964],[17.505446,-88.187989],[17.505381,-88.188008],[17.505312,-88.188032],[17.505181,-88.188066],[17.505172,-88.18803],[17.505056,-88.188044],[17.504978,-88.188085],[17.504846,-88.18808],[17.504806,-88.188115],[17.504615,-88.188158],[17.50455,-88.188147],[17.504463,-88.188142]]},{"id":"b_553113445","name":"","kind":"yes","height":23.8,"roofShape":"","center":[17.505022,-88.188054],"footprint":[[17.505063,-88.188071],[17.505056,-88.188044],[17.50505,-88.188018],[17.504968,-88.188031],[17.504975,-88.188058],[17.504978,-88.188085],[17.505063,-88.188071]]}];
export type PrincessHotelMassing={parent:NarcoBuilding;parts:readonly NarcoBuilding[];podiumHeightM:number;note:string};
export function resolvePrincessHotelMassing(records:readonly NarcoBuilding[]):PrincessHotelMassing|null{
 const parent=records.find(b=>b.id===PRINCESS_HOTEL_ID);
 if(!parent||!resolvePrincessHotelEvidence(parent))return null;
 const parts:NarcoBuilding[]=[];
 for(const snapshot of ARCHIVED_PARTS){
  const part=records.find(b=>b.id===snapshot.id);
  if(!part||part.name!==snapshot.name||part.kind!==snapshot.kind||part.height!==snapshot.height||
   part.heightEvidence!==undefined||part.roofShape!==snapshot.roofShape||
   JSON.stringify(part.center)!==JSON.stringify(snapshot.center)||JSON.stringify(part.footprint)!==JSON.stringify(snapshot.footprint)||
   !strictlyContainsFootprint(parent,part)||part.height<=parent.height)return null;
  parts.push(part);
 }
 return {parent,parts,podiumHeightM:parent.height,
  note:'provisional differentiated podium and upper masses; legacy 7/20.4/23.8 m estimates, architectural ownership/height not surveyed'};
}
