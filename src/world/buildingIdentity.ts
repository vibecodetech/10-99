/**
 * File: src/world/buildingIdentity.ts
 * Purpose: resolve source-backed building identities without guessing occupants.
 * Layer L2 read-only identity resolution; no external calls or source mutation.
 * Depends on: worldRegistryTypes.ts. Consumers: chunkBuildingBuilder.ts,
 * tests/urban-detail-repair.ts. Public: resolveBuildingIdentities, BuildingIdentity.
 * Units: WGS84 degrees. Deterministic; explicit building names take precedence.
 * Contract: only a uniquely contained named facility node may label an unnamed
 * building; conflicting or ambiguous occupants remain unresolved. No nearest match.
 * Limits: source snapshot not a current business directory; no multi-tenant mapping.
 * Tests: tests/urban-detail-repair.ts; CHANGELOG.md; world-reconstruction.md.
 * Status: implemented, validation pending.
 */
import type {NarcoBuilding,NarcoPoi} from './worldRegistryTypes.ts';
export type BuildingIdentity={name:string;kind:string;sourceId:string;source:'building-name'|'contained-poi'};
const facilityKinds=new Set(['bank','atm','hospital','clinic','doctors','dentist','pharmacy','police','fire_station','school','college','university','kindergarten','marketplace','restaurant','cafe','fuel','library','post_office','townhall','community_centre','place_of_worship','hotel','guest_house']);
function facility(p:NarcoPoi){return facilityKinds.has(p.kind)||p.kind.startsWith('shop:')||p.kind.startsWith('office:');}
function contains(b:NarcoBuilding,p:NarcoPoi):boolean{
 let hit=false;const ring=b.footprint;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,x]=ring[i],[c,y]=ring[j];
   // Boundary nodes are ambiguous, do not attach to either adjoining footprint.
   const dx=y-x,dy=c-a,cross=(p.lon-x)*dy-(p.lat-a)*dx;
   if(Math.abs(cross)<1e-14&&p.lon>=Math.min(x,y)&&p.lon<=Math.max(x,y)&&p.lat>=Math.min(a,c)&&p.lat<=Math.max(a,c))return false;
   if((a>p.lat)!==(c>p.lat)&&p.lon<(y-x)*(p.lat-a)/(c-a)+x)hit=!hit;
 }
 return hit;
}
export function resolveBuildingIdentities(buildings:readonly NarcoBuilding[],pois:readonly NarcoPoi[]):Map<string,BuildingIdentity>{
 const result=new Map<string,BuildingIdentity>(),candidates=new Map<string,NarcoPoi[]>();
 for(const b of buildings)if(b.name.trim())result.set(b.id,{name:b.name.trim(),kind:b.facilityKind||b.kind,sourceId:b.id,source:'building-name'});
 for(const p of pois){
   if(!p.name.trim()||!facility(p))continue;
   const matches=buildings.filter(b=>b.footprint.length>=3&&contains(b,p));
   if(matches.length!==1||result.has(matches[0].id))continue;
   const id=matches[0].id,items=candidates.get(id)??[];items.push(p);candidates.set(id,items);
 }
 for(const [id,items] of candidates){
   // Duplicate points with the same name/kind are safe; different occupants are not.
   if(items.some(p=>p.name.trim()!==items[0].name.trim()||p.kind!==items[0].kind))continue;
   const p=[...items].sort((a,b)=>a.id.localeCompare(b.id))[0];
   result.set(id,{name:p.name.trim(),kind:p.kind,sourceId:p.id,source:'contained-poi'});
 }
 return result;
}
