/**
 * File: src/planet/civilGroundReviewCompiler.ts — construction-time reviewed native ground compilation.
 * L2 pure compilation; owns returned asset, never mutates raw evidence or runtime state.
 * Depends on civilConstructionPlan, civilAreaPartition, civilPhysicalSurfacePlan,
 * civilPhysicalMesh, civilGroundAssemblyCodec, civilGroundReplacement, civilPhysicalBuffer.
 * Consumer scripts/narco/compileReviewedCivilGround.ts; tests/civil-reviewed-ground.ts.
 * Public compileReviewedCivilGround, CivilReviewControls. WGS84 degrees, local east/up/south
 * metres, ASL datum via chart. Explicit affine grade controls and complete paint/removal
 * inventory; no guessed surveys, slopes, colors, or missing geometry. Unknown/conflicting
 * source admission blocks compilation. The runtime must still validate actual legacy coverage.
 * Deterministic, no IO or gameplay changes. Scope remains self-contained ground, not bridges,
 * canals, monuments or coordinated cross-chunk construction. Knowledge notes/continuation.md.
 * Status: staged, synthetic integration only.
 */
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
import type {CivilGroundAssembly} from '../world/civilGroundAssembly.ts';
import {planCivilConstruction} from './civilConstructionPlan.ts';
import {partitionCivilAreas} from './civilAreaPartition.ts';
import {prepareCivilPhysicalCells,type CivilGradeBasis} from './civilPhysicalSurfacePlan.ts';
import {buildCivilPhysicalMesh} from './civilPhysicalMesh.ts';
import {encodeCivilGroundMesh,requireGroundChart} from './civilGroundAssemblyCodec.ts';
import {replaceReviewedCivilGround,type CivilGroundTargets} from './civilGroundReplacement.ts';
import type {CivilBuffer,CivilPhysicalChart,CivilPhysicalStrip} from './civilPhysicalBuffer.ts';
import type {CivilRefugeGrade} from './civilRefugeGrade.ts';
import type {CivilXZ} from './civilFootprintGeometry.ts';

type Plane={originY:number;slopeX:number;slopeZ:number};
type MaterialControl=CivilGradeBasis&{material:string;wallMaterial:string|null};
type AreaControl=MaterialControl&{id:string;plane:Plane;exterior:Plane};
type RefugeControl=MaterialControl&{pathId:string;islandId:string;grade:CivilRefugeGrade;exterior:Plane};
export type CivilReviewControls={schema:1;chart:CivilPhysicalChart;bounds:{minLat:number;maxLat:number;minLon:number;maxLon:number};
 evidenceIds:readonly string[];areas:readonly AreaControl[];refuges:readonly RefugeControl[];
 meta:Omit<CivilGroundAssembly,'schema'|'tops'|'walls'|'sourceIds'>};
/** Validate the full supplied review inventory, including unused controls. */
function index<T>(items:readonly T[],key:(v:T)=>string):Map<string,T>{
 const result=new Map<string,T>();
 for(const item of items){const id=key(item);if(!id.trim()||result.has(id))throw Error('Duplicate/empty review control '+id);result.set(id,item);}
 return result;
}
function height(plane:Plane): (p:CivilXZ)=>number{
 if(!plane||![plane.originY,plane.slopeX,plane.slopeZ].every(Number.isFinite))throw Error('Invalid explicit grade plane');
 return p=>plane.originY+plane.slopeX*p.x+plane.slopeZ*p.z;
}
const pair=(pathId:string,islandId:string)=>pathId+'@'+islandId;
/** Compile only specifically selected original features. Complete source records
 * not selected stay in the archive; unresolved selected features fail closed. */
export function compileReviewedCivilGround(records:readonly CivilSourceEvidence[],c:CivilReviewControls):CivilGroundAssembly{
 requireGroundChart(c.chart);
 if(c.schema!==1||!c.meta.reviewReference?.trim()||!c.meta.markingReviewReference?.trim()||!c.evidenceIds.length)throw Error('Missing explicit review controls');
 const source=index(records,r=>r.id),chosen=index(c.evidenceIds,id=>id);
 const evidence=[...chosen.keys()].map(id=>{const r=source.get(id);if(!r)throw Error('Missing selected source '+id);return r;});
 const plan=planCivilConstruction(evidence,([lat,lon])=>({x:(lon-c.chart.lon)*c.chart.mx,z:(c.chart.lat-lat)*c.chart.my}));
 if(plan.issues.length)throw Error('Unresolved selected civil source: '+JSON.stringify(plan.issues));
 const partition=partitionCivilAreas(plan),areaControls=index(c.areas,v=>v.id),refugeControls=index(c.refuges,v=>pair(v.pathId,v.islandId));
 const exterior=new Map<string,(p:CivilXZ)=>number>();
 // Unused controls indicate stale or mistyped source review, not a default.
 const used=new Set<string>(),usedRefuges=new Set<string>();
 const physical=prepareCivilPhysicalCells(partition,s=>{
  const g=areaControls.get(s.id);if(!g)return null;used.add(s.id);exterior.set(s.id,height(g.exterior));return {...g,heightAt:height(g.plane)};
 },(pathId,island)=>{
  const key=pair(pathId,island.id),g=refugeControls.get(key);if(!g)return null;usedRefuges.add(key);exterior.set(key,height(g.exterior));return g;
 });
 if(physical.issues.length||!physical.cells.length)throw Error('Incomplete physical grade review: '+JSON.stringify(physical.issues));
 if(used.size!==areaControls.size||usedRefuges.size!==refugeControls.size)throw Error('Unused grade review controls');
 const mesh=buildCivilPhysicalMesh(physical.cells,(p,cell)=>exterior.get(cell.sourceId)?.(p)??null);
 // The marking inventory is explicitly reviewed (not inferred from a tag or
 // a generic junction). Every marking must refer to a selected source.
 if(c.meta.markings.some(m=>!chosen.has(m.sourceId)))throw Error('Marking lacks selected source evidence');
 const sourceIds=[...new Set([...chosen.keys(),...mesh.tops.map(t=>t.sourceId),...mesh.walls.map(t=>t.sourceId)])].sort();
 const gradeEvidence=[...physical.decisions].sort(([a],[b])=>a.localeCompare(b)).map(([id,grade])=>({id,...grade}));
 const asset=encodeCivilGroundMesh(mesh,c.chart,{...c.meta,sourceIds,gradeEvidence});
 // Validate the exact round-trip runtime decoding, scope, overlap, wall
 // attachment and marking support before serializing. Empty targets are
 // intentional: this is asset preflight, NOT legacy coverage or acceptance.
 const empty=():CivilBuffer=>({pos:[],norm:[],uv:[]});
 const buffers={asphalt:empty(),unpaved:empty(),concreteRoad:empty(),curb:empty(),redCurb:empty(),yellowCurb:empty(),turf:empty(),laneWhite:empty(),laneYellow:empty()};
 const target:CivilGroundTargets<CivilPhysicalStrip,{kind:string}>={buffers,strips:[],disks:[]};
 const audit=replaceReviewedCivilGround(asset,{chunkId:asset.chunkId,roadIds:asset.roadIds,junctionKeys:asset.junctionKeys,roundaboutIds:asset.roundaboutIds,foreignOwners:false,protectedStructures:false,bounds:c.bounds,obstacles:[]},c.chart,target,s=>s);
 if(audit.status!=='replaced')throw Error('Native asset preflight blocked: '+audit.reason);
 return asset;
}
