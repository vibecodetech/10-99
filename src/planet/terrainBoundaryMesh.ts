/**
 * R248 terrainBreaklineTopology.ts partitions finite edge intersections before sampled classification; full constrained interior triangulation remains open. See r248-breakline-audit.md.
 * R247 uses terrainTransitionPrecision.ts to resolve finite-feature edge brackets to 2 mm instead of 53.6 mm; shared index and face topology retained.
 * File: src/planet/terrainBoundaryMesh.ts — conforming local terrain boundaries.
 * L3 derived mesh only. Refine edges across water, natural ground and seated
 * infrastructure. Does not change surveys, bed heights, water stage or support.
 * Depends on three, ./localTerrainFrame.ts, ./microTerrainGeometry.ts and
 * ./microTerrainGrid.ts and ./terrainBoundarySubdivision.ts. Consumers ./localEnvironment.ts and ./localTerrainSurface.ts.
 * Public refineTerrainBoundaries and MAX_BOUNDARY_VERTICES. Inputs are the
 * completed base grid in tangent east/south metres and matching ownership bytes.
 * Returns the input or a detached geometry plus dry flags. Caller disposes new
 * geometries. Deterministic for stable source callbacks. No IO or L2 mutation.
 * R236 optional finite canal feature predicate discovers constraints between
 * homogeneous samples; terrainConstraintIntersection.ts type contract.
 * Invalid attributes and nonfinite projections throw. Unmapped islands,
 * multiple transitions per edge and exact vertical walls remain unresolved.
 * Vertex budget retained. Tests terrain-feature-refinement.ts; r236-audit.md.
 * Tests tests/local-terrain-surface.ts and tests/local-patch-publication.ts.
 * Decision and pending CHANGELOG.md entry in artifacts/r222-terrain-audit.md.
 * Implemented R222, browser validation pending.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import {BufferAttribute,BufferGeometry} from 'three';
import {partitionTerrainBreaklines} from './terrainBreaklineTopology.ts';
import type {BreaklineRing} from './terrainBreaklineStations.ts';
import {terrainTransitionBracket} from './terrainTransitionPrecision.ts';
import {subdivideBoundaries} from './terrainBoundarySubdivision.ts';
import {MAX_MICRO_TERRAIN_VERTICES} from './microTerrainGrid.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import type {TerrainVertex} from './microTerrainGeometry.ts';
import type {ConstraintTriangle} from './terrainConstraintIntersection.ts';

// Every original vertex has at most three forward edges in a rectangular
// triangulation. Each edge adds at most one point per side of the boundary.
// Allow one hexagon center per three-way triangle in addition to edge pairs.
export const MAX_BOUNDARY_VERTICES=9*24576;
type Pair=readonly [number,number];
type Probe=(x:number,z:number)=>TerrainVertex;

/** Stage new chart, position and color values together, leaving the immutable
 * base chart available for later rebuilds and independent native review. */
export function refineTerrainBoundaries(base:BufferGeometry,frame:LocalTerrainFrame,
 initial:Uint8Array,dry:Uint8Array,probe:Probe,
 featureTouches?:(triangle:ConstraintTriangle)=>boolean,
 featureRings?:(triangle:ConstraintTriangle)=>readonly BreaklineRing[]):{geometry:BufferGeometry;dry:Uint8Array}{
 const grid=base.getAttribute('aMicroXZ'),pos=base.getAttribute('position'),color=base.getAttribute('color');
 const count=grid.count,index=base.index?.array;
 if(!index||count>MAX_MICRO_TERRAIN_VERTICES||count!==initial.length||count!==dry.length||
    pos.count!==count||color.count!==count)throw Error('Invalid terrain boundary inputs');
 // Homogeneous labels cannot rule out a narrow finite canal between vertices.
 const homogeneous=initial.every(v=>v===initial[0]);
 if(homogeneous&&!featureTouches&&!featureRings)return {geometry:base,dry};
 const chart:number[]=[],positions:number[]=[],colors:number[]=[],extraDry:number[]=[],faces:number[]=[];
 const labels=Array.from(initial);
 const X=(i:number)=>i<count?grid.getX(i):chart[(i-count)*2];
 const Z=(i:number)=>i<count?grid.getY(i):chart[(i-count)*2+1];
 const edges=new Map<number,Pair>();
 const point={x:0,y:0,z:0};

 // Store the exact sampled point. A bracket endpoint still at its original
 // corner reuses that index, avoiding coincident slivers and duplicate normals.
 function append(x:number,z:number,v:TerrainVertex):number{
  const id=count+extraDry.length;
  if(id>=MAX_BOUNDARY_VERTICES)throw RangeError('Terrain boundary vertex budget');
  frame.point(v.lat,v.lon,v.elev,point);
  labels.push(v.label);chart.push(x,z);positions.push(point.x,point.y,point.z);
  colors.push(v.r,v.g,v.b);extraDry.push(v.label===0?0:1);
  return id;
 }

 // Refine bends before solving the final crossings. Both production base
 // grids reach the same nominal 2.42 m spacing near sampled transitions.
 const subdivided=subdivideBoundaries(index,count===65*65?2:1,labels,(a,b)=>{
  const x=Math.fround((X(a)+X(b))/2),z=Math.fround((Z(a)+Z(b))/2);
  return append(x,z,probe(x,z));
 },featureTouches?(a,b,c)=>featureTouches([[X(a),Z(a)],[X(b),Z(b)],[X(c),Z(c)]]):undefined);
 // R248 geometry-driven edge partition runs before the remaining sampled
 // label transition pass. Every incident face receives the same edge indices.
 const triangles=featureRings?partitionTerrainBreaklines(subdivided,i=>[X(i),Z(i)],featureRings,
  ([x,z])=>append(x,z,probe(x,z))):subdivided;
 // Preserve base identity if no actual constraints admitted a subdivision.
 if(homogeneous&&triangles===index)return {geometry:base,dry};
 const stride=labels.length;

 // Bracket each transition once, starting on the wet side when present.
 // At most eight halvings bound a 64-segment diagonal bracket to 5.36 cm. No
 // interpolation between bed and dry samples is used to classify a point.
 function split(a:number,b:number):Pair{
  const reverse=labels[a]>labels[b],i=reverse?b:a,j=reverse?a:b;
  const key=i*stride+j;
  let pair=edges.get(key);
  if(!pair){
   // A 5.36 cm bracket is wider than the inner face overlap of a
   // typical retaining wall. Resolve finite-feature transitions to 2 mm.
   // Non-feature terrain keeps the historical bounded sampling policy.
   const result=terrainTransitionBracket([X(i),Z(i)],[X(j),Z(j)],labels[i],probe,!!featureTouches);
   pair=[result.left?append(result.a[0],result.a[1],result.left):i,
     result.right?append(result.b[0],result.b[1],result.right):j];
   edges.set(key,pair);
  }
  return reverse?[pair[1],pair[0]]:pair;
 }

 // A transition closer than one search interval can end at an existing
 // corner. Drop only collapsed faces, keeping all shared edges conforming.
 function face(a:number,b:number,c:number):void{
  if(a!==b&&a!==c&&b!==c)faces.push(a,b,c);
 }

 // Rotate, never reverse, so the isolated corner is first. Both neighbors
 // reuse the same split indices regardless of winding or traversal order.
 function cut(a:number,b:number,c:number):void{
  const [p,q]=split(a,b),[r,s]=split(a,c);
  face(a,p,r);
  if(labels[b]===labels[c]){
   // Connect the narrow transition strip, then the remaining quadrilateral.
   // At a collapsed apex the opposite edge retains two distinct points.
   // Choose the other diagonal to avoid three collinear chart vertices.
   if(p===a){face(p,q,r);face(q,s,r);}
   else{face(p,q,s);face(p,s,r);}
   face(q,b,c);face(q,c,s);
  }else{
   // At a three-way join each of the three edges owns a pair. Connect
   // the inner hexagon using distinct sides to avoid collinear fans.
   const [t,u]=split(b,c);
   face(q,b,t);face(u,c,s);
   // Use a sampled interior point so a collapsed corner cannot force
   // three collinear positions into a fan rooted on the same original edge.
   const ring=[p,q,t,u,s,r];
   const x=Math.fround(ring.reduce((sum,i)=>sum+X(i),0)/6);
   const z=Math.fround(ring.reduce((sum,i)=>sum+Z(i),0)/6);
   const center=append(x,z,probe(x,z));
   for(let n=0;n<6;n++)face(ring[n],ring[(n+1)%6],center);
  }
 }
 for(let k=0;k<triangles.length;k+=3){
  const a=triangles[k],b=triangles[k+1],c=triangles[k+2];
  if(labels[a]===labels[b]&&labels[b]===labels[c])face(a,b,c);
  else if(labels[a]===labels[b])cut(c,a,b);
  else if(labels[a]===labels[c])cut(b,c,a);
  else cut(a,b,c);
 }

 // Verify encoded values before a new geometry can replace the resident one.
 function joined(name:string,values:number[],size:number):BufferAttribute{
  const data=new Float32Array((count+extraDry.length)*size);
  data.set(base.getAttribute(name).array);data.set(values,count*size);
  for(let i=count*size;i<data.length;i++)if(!Number.isFinite(data[i]))throw Error('Nonfinite boundary '+name);
  return new BufferAttribute(data,size);
 }
 const geometry=new BufferGeometry();
 try{
  geometry.setAttribute('position',joined('position',positions,3));
  geometry.setAttribute('color',joined('color',colors,3));
  geometry.setAttribute('aMicroXZ',joined('aMicroXZ',chart,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  // Reject invalid derived values even if the inputs individually fit Float32.
  if(!Number.isFinite(geometry.boundingSphere?.radius)||geometry.getAttribute('normal').array.some((x:number)=>!Number.isFinite(x)))
   throw Error('Invalid terrain boundary normals or bounds');
  const classification=new Uint8Array(count+extraDry.length);
  classification.set(dry);classification.set(extraDry,count);
  return {geometry,dry:classification};
 }catch(error){geometry.dispose();throw error;}
}
