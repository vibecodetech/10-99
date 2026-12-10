/**
 * File: src/planet/civilConstructionPlan.ts — native civil evidence admission.
 * L3 construction planning, no renderer, terrain mutation, survey or IO.
 * Depends on ../world/civilSourceEvidence.ts (type), civilFootprintGeometry.ts,
 * civilPathFootprint.ts. Consumers civilCrossingProjection.ts and future
 * mapped area/refuge mesh builders. Public planCivilConstruction, civilMetres.
 * WGS84 input through caller projection, east/south metres output.
 * Deterministic. Original areas and paths are independent of road width
 * inference. Unknown width/style/grade/finish stays explicitly unknown unless an exact
 * source-path binding supplies a labeled paint-only type estimate.
 * Consumer civilCrossingSourceBinding.ts supplies the optional estimator.
 * Tests native-crossing-ladder.ts; no surveyed marking dimensions.
 * No source area becomes a centreline or a surveyed height. Unsupported
 * non-ground structures and incomplete records remain diagnostic evidence.
 * Explicit multipolygon relations use civilRelationAreaPlan.ts; nested or
 * ambiguous roles require review. Surveyed curb heights and
 * source node-only crossing direction require separate reconstruction.
 * Tests civil-physical-footprints.ts; knowledge world-reconstruction.md.
 * Status: staged, uncommitted.
 */
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../world/civilSourceEvidence.ts';
import {triangulateCivilRing,type CivilTriangle,type CivilXZ} from './civilFootprintGeometry.ts';
import {civilPathSections,type CivilPathSection} from './civilPathFootprint.ts';
import {triangulateCivilRelation} from './civilRelationAreaPlan.ts';
export type CivilAreaPlan={id:string;role:'vehicle'|'pedestrian'|'island';triangles:CivilTriangle[];surface:string|null;kerbHeightM:number|null;source:CivilSourceEvidence};
export type CivilPathPlan={id:string;role:'crossing'|'refuge';sections:CivilPathSection[];widthM:number;marking:'zebra'|'ladder'|'unmarked'|'unknown'|'unsupported';widthBasis?:'source-tag'|'path-type-estimate';source: CivilSourceEvidence};
export type CivilPlanIssue={id:string;reason:string};
export type CivilConstructionPlan={areas:CivilAreaPlan[];paths:CivilPathPlan[];issues:CivilPlanIssue[]};
const pedestrian=new Set(['footway','pedestrian','cycleway','path']);

/** OSM length tag: accept explicit metre quantities only. Other syntax is
 * retained as raw evidence, not silently coerced into a numeric width. */
export function civilMetres(raw:string|undefined):number|null{
 if(raw===undefined||!/^\s*(?:\d+(?:\.\d+)?|\.\d+)\s*(?:m)?\s*$/.test(raw))return null;
 const n=Number.parseFloat(raw);return Number.isFinite(n)&&n>=0?n:null;
}

/** An explicit bridge, tunnel or nonzero layer is not ordinary ground. */
function ground(tags:Readonly<Record<string,string>>):boolean{
 return (!tags.bridge||tags.bridge==='no')&&(!tags.tunnel||tags.tunnel==='no')&&
  (tags.layer===undefined||tags.layer==='0')&&tags.location!=='underground'&&tags.indoor!=='yes';
}

/** A marked crossing is not necessarily zebra. Only explicitly recorded
 * zebra or ladder style is admitted by the current paint generator. */
export function civilCrossingStyle(r:CivilSourceEvidence):CivilPathPlan['marking']{
 if(r.marking==='unmarked')return 'unmarked';
 if(r.marking==='conflict')return 'unsupported';
 if(r.marking!=='marked')return 'unknown';
 const modern=r.tags['crossing:markings'];
 if(modern==='ladder')return 'ladder';
 return modern==='zebra'||modern===undefined&&r.tags.crossing==='zebra'?'zebra':'unsupported';
}

/** Admit complete finite source geometry without changing its identity.
 * Failures for unsupported source detail are recorded with the source ID;
 * malformed admitted polygons/paths throw and block construction. */
export function planCivilConstruction(records:readonly CivilSourceEvidence[],project:(p:CivilSourceCoordinate)=>CivilXZ,estimateWidth?:(source:CivilSourceEvidence)=>number|null):CivilConstructionPlan{
 const result:CivilConstructionPlan={areas:[],paths:[],issues:[]},seen=new Set<string>();
 // Exact shared source node identity, not rounded coordinate proximity,
 // links crossing restrictions and contradictory marking evidence.
 const nodes=new Map(records.filter(r=>r.sourceType==='node').map(r=>[r.sourceId,r]));
 for(const r of records){
  if(seen.has(r.id))throw Error('Duplicate civil construction source '+r.id);seen.add(r.id);
  const area=r.roles.includes('island_area')||r.roles.includes('pavement_area');
  const path=r.roles.includes('crossing')||r.roles.includes('refuge_path')||r.roles.includes('crossing_restriction');
  if(!area&&!path)continue;
  const issue=(reason:string)=>result.issues.push({id:r.id,reason});
  if(r.roles.includes('crossing_restriction')){issue('crossing explicitly restricted');continue;}
  if(!ground(r.tags)){issue('non-ground source requires separate vertical reconstruction');continue;}
  if(r.geometryKind==='incomplete'||r.coordinates.some(p=>p===null)){issue('incomplete source geometry');continue;}
  if(area){
   if(r.geometryKind!=='area'&&r.geometryKind!=='multipolygon'){issue('area role lacks closed polygon');continue;}
   if(r.roles.includes('island_area')&&r.roles.includes('pavement_area')){issue('conflicting area roles');continue;}
   const role=r.roles.includes('island_area')?'island':pedestrian.has(r.tags['area:highway']??r.tags.highway)?'pedestrian':'vehicle';
   let triangles:CivilTriangle[];
   if(r.geometryKind==='multipolygon'){
    if(r.sourceType!=='relation'||!r.relation)throw Error('Missing civil relation geometry '+r.id);
    triangles=triangulateCivilRelation(r.relation,project);
   }else{
    const first=r.coordinates[0],last=r.coordinates.at(-1);
    if(!first||!last||r.nodeRefs[0]!==r.nodeRefs.at(-1)||first[0]!==last[0]||first[1]!==last[1])throw Error('Unclosed civil area '+r.id);
    triangles=triangulateCivilRing(r.coordinates.map(p=>project(p!)));
   }
   result.areas.push({id:r.id,role,triangles,surface:r.tags.surface??null,kerbHeightM:civilMetres(r.tags['kerb:height']),source:r});
   continue;
  }
  // A node identifies crossing presence but supplies neither path direction
  // nor its endpoints; do not paint perpendicular to an arbitrary road.
  if(r.geometryKind!=='line'){issue('crossing point needs path association');continue;}
  const role=r.roles.includes('refuge_path')?'refuge':'crossing';
  let marking:CivilPathPlan['marking']=role==='refuge'?'unmarked':civilCrossingStyle(r);
  // Only explicitly styled crossing lines may use the independently
  // associated path's labeled width estimate. Invalid tags are not missing.
  const tagged=civilMetres(r.tags.width);
  const estimate=tagged===null&&r.tags.width===undefined&&role==='crossing'&&(marking==='zebra'||marking==='ladder')?estimateWidth?.(r)??null:null;
  const width=tagged??estimate;
  if(width===null||!Number.isFinite(width)||width<=0){issue('path width unknown');continue;}
  const widthBasis=tagged===null?'path-type-estimate':'source-tag';
  if(widthBasis==='path-type-estimate')issue('crossing width provisional path-type estimate; physical survey required');
  if(role==='crossing'){
   const associated=r.nodeRefs.flatMap(id=>{const n=nodes.get(id);return n?[n]:[];});
   // Node-specific zebra evidence does not establish the marking of an
   // entire multi-carriageway path. Do not propagate it to another road.
   if(associated.some(n=>n.roles.includes('crossing_restriction')||n.marking==='conflict'||
     (marking==='zebra'||marking==='ladder')&&(n.marking==='unmarked'||(['zebra','ladder'].includes(civilCrossingStyle(n))&&civilCrossingStyle(n)!==marking))||marking==='unmarked'&&n.marking==='marked')){
    marking='unsupported';issue('contradictory exact-node crossing evidence');
   }else if(marking==='unknown'&&associated.some(n=>n.marking==='marked'))issue('node-specific marking needs road association');
  }
  if(marking==='unsupported')issue('marking style unsupported or contradictory');
  if(role==='crossing'&&marking==='unknown')issue('marking style unknown');
  result.paths.push({id:r.id,role,sections:civilPathSections(r.coordinates.map(p=>project(p!)),width),widthM:width,widthBasis,marking,source:r});
 }
 return result;
}
