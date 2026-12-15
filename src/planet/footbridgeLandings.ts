/**
 * src/planet/footbridgeLandings.ts — L2 provisional canal path grade.
 * planFootbridgeLandings returns a build-local approach datum map for
 * ./chunkCorridorTopology.ts. Reads ../world/worldRegistryTypes.ts,
 * ./roadPathOwnership.ts and ./chunkCorridorTypes.ts. No terrain edits.
 * WGS84 degrees, local east/south and ASL metres. Deterministic per build,
 * no persistence. Ignore conflicting or incomplete witnesses. Connected paths
 * still required by ./canalFootbridgeGrade.ts for physical deck admission.
 * Implemented R232. tests/canal-footbridge.ts, r232-audit.md, CHANGELOG.md.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isNonVehiclePath} from './roadPathOwnership.ts';
import {quantizeCoordKey,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

type Local={east:number;south:number;rawElev:number};
export function planFootbridgeLandings(roads:NarcoRoad[],local:(lat:number,lon:number)=>Local,
 nearest:(e:number,s:number)=>ResolvedWaterwaySegment|null){
 const result=new Map<string,number>(),ambiguous=new Set<string>();
 for(const road of roads){
  // Do not infer across curved bridges, highway decks or multiple channels.
  if(!road.bridge||!isNonVehiclePath(road)||road.coords.length!==2)continue;
  const [a,b]=road.coords.map(p=>local(...p));
  const w=nearest(a.east,a.south);
  if(!w||w.kind!=='canal'||nearest(b.east,b.south)!==w)continue;
  const side=(p:Local)=>(p.east-w.a.e)*w.nx+(p.south-w.a.s)*w.nz;
  const u=side(a),v=side(b);
  if(u*v>=0)continue;
  // Verify the crossing lies on the finite segment, not its extension.
  const t=u/(u-v);
  const along=(a.east+t*(b.east-a.east)-w.a.e)*w.ux+(a.south+t*(b.south-a.south)-w.a.s)*w.uz;
  if(along<0||along>w.len)continue;
  // A carved bed is not a landing survey. Prefer the opposite surviving
  // ground only within 25 cm of the independently smoothed coping estimate.
  const i=a.rawElev<1.15?0:1;
  const [wet,dry]=i===0?[a,b]:[b,a];
  if(wet.rawElev>=1.15||Math.abs(side(wet))>w.halfW||dry.rawElev<1.42||
    Math.abs(dry.rawElev-(w.bankTopAsl+.04))>.25)continue;
  const key=quantizeCoordKey(...road.coords[i]);
  if(result.has(key)&&result.get(key)!==dry.rawElev)ambiguous.add(key);
  result.set(key,dry.rawElev);
 }
 // Never let source iteration order settle incompatible heights.
 for(const key of ambiguous)result.delete(key);
 return result;
}
