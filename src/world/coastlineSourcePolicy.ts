/**
 * File: src/world/coastlineSourcePolicy.ts — exact-source coastal ownership.
 * Purpose: replace a demonstrated inaccurate cold-start shoreline chord with
 * a construction-time copy of the persisted detailed coastline; prevent a
 * simplified overview from competing with the same detailed feature.
 * Layer L2 derived reference; immutable source remains in public/narco-world.
 * Depends on ./coastlineSnapshots.ts. Consumer src/world/narcoHydrology.ts.
 * Public: COLD_DETAIL_COASTS, resolveCoastOwnership. WGS84 [lat,lon] degrees.
 * Deterministic, no IO; exact ordered endpoints and source ID identify coverage.
 * Unknown/reversed/different-endpoint features are not silently suppressed.
 * R222 CoastCoverage tracks directed source reduction globally. Other conflicts require
 * source evidence. See artifacts/r222-terrain-audit.md and CHANGELOG.md. New source endpoint drift requires re-review.
 * Tests: tests/coastal-building-ground.ts; knowledge world-reconstruction.md;
 * owner issue #1 MS1128-01; CHANGELOG.md. Status: implemented, CI pending.
 */
type Coord=readonly [number,number];
type CoastReference={sourceId:string;seedId:string;coords:readonly Coord[]};
export type CoastOwnership={key:string;priority:1|2|3;superseded?:boolean};

import {STARTUP_COASTS} from './coastlineSnapshots.ts';
export const COLD_DETAIL_COASTS:readonly CoastReference[]=STARTUP_COASTS;

function same(a:Coord|undefined,b:Coord|undefined):boolean{
 return Boolean(a&&b&&a[0]===b[0]&&a[1]===b[1]);
}

/** Match directed full-feature endpoints; never prefer a distant unrelated coast
 * merely because it has a more detailed source class. Source revision owns
 * updated intermediate points once its exact covered feature hydrates. */
export function resolveCoastOwnership(id:string,coords:readonly Coord[]):CoastOwnership|undefined{
 for(const ref of COLD_DETAIL_COASTS){
  if(!same(coords[0],ref.coords[0])||!same(coords.at(-1),ref.coords.at(-1)))continue;
  if(id===ref.sourceId)return {key:ref.sourceId,priority:3};
  if(id===ref.seedId)return {key:ref.sourceId,priority:2};
  if(id.startsWith('ov_c_')&&reduction(coords,ref.coords))return {key:ref.sourceId,priority:1};
 }
 return undefined;
}

// A simplified way must preserve both directed endpoints and every retained
// vertex in order. Coincident bounding boxes alone cannot establish ownership.
function reduction(short:readonly Coord[],full:readonly Coord[]):boolean{
 if(short.length<2||short.length>full.length||!same(short[0],full[0])||!same(short.at(-1),full.at(-1)))return false;
 let i=0;
 for(const point of full)if(same(point,short[i])&&++i===short.length)return true;
 return false;
}

type Covered={coords:readonly Coord[];owner:CoastOwnership};
/** Per-index admission. Older segments share their authority object, so
 * source arrival never requires removing buckets or mutating source arrays. */
export class CoastCoverage{
 private readonly intervals=new Map<string,Covered[]>();
 register(id:string,coords:readonly Coord[]):CoastOwnership{
  const known=resolveCoastOwnership(id,coords);
  const owner:CoastOwnership=known??{key:id,priority:id.startsWith('ov_c_')?1:3};
  // Closed rings need source identity. Different islands may touch at a node.
  if(same(coords[0],coords.at(-1)))return owner;
  const key=JSON.stringify([coords[0],coords.at(-1)]);
  const group=this.intervals.get(key)??[];
  for(const prior of group){
   // Preserve equal-authority sources. Reconcile in either ingestion order.
   if(prior.owner.priority===owner.priority)continue;
   const older=prior.owner.priority<owner.priority?prior:{coords,owner};
   const better=prior.owner.priority>owner.priority?prior:{coords,owner};
   // Known revisions may replace internal points. Unknown features need
   // proof of directed simplification, never proximity or a rounded match.
   if(older.owner.key===better.owner.key||reduction(older.coords,better.coords))older.owner.superseded=true;
  }
  group.push({coords,owner});
  this.intervals.set(key,group);
  return owner;
 }
}
