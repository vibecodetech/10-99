/**
 * File: src/planet/collisionIndexAdmission.ts — detached collider index admission.
 * L3 construction; validates typed physical fields and bounded cell enumeration.
 * Owns only a per-build reference budget, not geometry, registry, mesh or IO.
 * Depends on collisionQueryInput.ts, worldCollisionTypes.ts, pedestrianDeckSupport.ts (types).
 * R174 admits the immutable CollisionBundleSnapshot view, not a writable alias.
 * Consumers: worldCollisionIndex.ts, architectureCollisionRecords.ts,
 * tests/collision-index-budget.ts, tests/architecture-collision-admission.ts.
 * WGS84 degrees, legacy ASL/SI metres, cell counts.
 * Public validateCollisionBundle, validateCollisionRecords, createCollisionCellBudget;
 * deterministic, synchronous.
 * Canonical nonpolar chunk bounds, finite collider fields, nonnegative extents,
 * ordered intervals, finite triangle vertices, wall ring enclosed by its bounds;
 * no mutation or clipping of geometry.
 * Oversized/unsafe packed rectangles throw RangeError before their enumeration.
 * Provisional resource limits: 65536 cells/collider, 2000000 references/build.
 * This is not a polar/seam chart, general mesh validator or measured memory budget.
 * Tests: tests/collision-index-admission.ts, tests/collision-index-budget.ts;
 * artifacts/r173-index-admission-audit.md,
 * r173-dependency-delta.md, r174-prepared-index-audit.md, r176-ring-envelope-audit.md;
 * CHANGELOG.md v0.1.139-alpha baseline. Status: R218 scoped candidate; shared record-only validation before architecture admission.
 */
import {requireCollisionPosition,requireCollisionHeight,requireCollisionRadius} from './collisionQueryInput.ts';
import type {CollisionBundleSnapshot} from './worldCollisionTypes.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';

/** Bounds are canonical and ordered; collider bounds may extend outside the owner chunk. */
function bounds(minLat:number,maxLat:number,minLon:number,maxLon:number):void{
 requireCollisionPosition(minLat,minLon);requireCollisionPosition(maxLat,maxLon);
 if(minLat>maxLat||minLon>maxLon)throw new RangeError('Reversed collision bounds');
}
/** Heights are signed; reject inverted volumes without imposing a datum floor. */
function interval(base:number,top:number):void{
 requireCollisionHeight(base,'volume base');requireCollisionHeight(top,'volume top');
 if(top<base)throw new RangeError('Inverted collision volume');
}
/** Validate actual stored vertices; degenerate finite faces retain existing query semantics. */
function triangles(faces:readonly DeckTriangle[]|undefined):void{
 if(faces===undefined)return;
 if(!Array.isArray(faces))throw new RangeError('Invalid collision triangle collection');
 for(const face of faces){
  if(!Array.isArray(face)||face.length!==3)throw new RangeError('Invalid collision triangle');
  for(const vertex of face){
   if(!Array.isArray(vertex)||vertex.length!==3)throw new RangeError('Invalid collision vertex');
   requireCollisionPosition(vertex[0],vertex[1]);requireCollisionHeight(vertex[2],'triangle elevation');
  }
 }
}
/** Admission occurs before index allocation, including fields used only by metadata or padding. */
export function validateCollisionBundle(b:CollisionBundleSnapshot):void{
 // Retain the existing chunk-level diagnostic while preserving its underlying cause.
 try{bounds(b.minLat,b.maxLat,b.minLon,b.maxLon);}catch(error){
  throw new RangeError('Invalid collision chunk bounds',{cause:error});
 }
 if(Math.abs(b.minLat)===90||Math.abs(b.maxLat)===90)throw new RangeError('Collision chunk requires a nonpolar chart');
 if(!Number.isSafeInteger(b.culvertCount)||b.culvertCount<0)throw new RangeError('Invalid collision culvert count');
 validateCollisionRecords(b);
}

/** Shared physical record checks, independent of chunk ownership and indexing budget.
 * Architecture packets carry records, not complete collision bundles. */
export function validateCollisionRecords(b:Pick<CollisionBundleSnapshot,'strips'|'disks'|'barriers'|'buildings'>):void{
 for(const s of b.strips){
  requireCollisionPosition(s.lat1,s.lon1);requireCollisionPosition(s.lat2,s.lon2);
  requireCollisionRadius(s.halfWidthM,'strip half width');requireCollisionRadius(s.roadWidthM,'road width');
  requireCollisionHeight(s.startElevM,'strip start');requireCollisionHeight(s.endElevM,'strip end');
  if(s.solidThicknessM!==undefined)requireCollisionRadius(s.solidThicknessM,'slab thickness');
  triangles(s.triangles);
 }
 for(const d of b.disks){
  requireCollisionPosition(d.centerLat,d.centerLon);requireCollisionRadius(d.outerRadiusM,'disk outer radius');
  requireCollisionRadius(d.innerRadiusM,'disk inner radius');requireCollisionHeight(d.elevM,'disk elevation');
  if(d.innerRadiusM>d.outerRadiusM)throw new RangeError('Inverted collision annulus');
  triangles(d.triangles);
 }
 for(const bar of b.barriers){
  requireCollisionPosition(bar.lat1,bar.lon1);requireCollisionPosition(bar.lat2,bar.lon2);
  requireCollisionRadius(bar.thicknessM,'barrier thickness');
  interval(bar.baseElevM,bar.topElevM);interval(bar.endBaseElevM??bar.baseElevM,bar.endTopElevM??bar.topElevM);
 }
 for(const building of b.buildings){
  bounds(building.minLat,building.maxLat,building.minLon,building.maxLon);
  interval(building.baseElevM,building.roofElevM);
  if(building.interiorCeilingM!==undefined)requireCollisionHeight(building.interiorCeilingM,'interior ceiling');
  if(!Array.isArray(building.ring)||building.ring.length<3)throw new RangeError('Invalid collision building ring');
  for(const vertex of building.ring){
   if(!Array.isArray(vertex)||vertex.length!==2)throw new RangeError('Invalid collision ring vertex');
   requireCollisionPosition(vertex[0],vertex[1]);
   // Wall queries and cell indexing trust this envelope. Reject contradictory
   // metadata, retaining conservative bounds and separately indexed roof eaves.
   if(vertex[0]<building.minLat||vertex[0]>building.maxLat||
      vertex[1]<building.minLon||vertex[1]>building.maxLon)
    throw new RangeError('Collision building ring outside bounds');
  }
  triangles(building.roofTriangles);
 }
}

const MAX_COLLIDER_CELLS=65536,MAX_BUILD_REFERENCES=2000000;
/** Reserve work before loops. Safe integer rows/columns and the existing key
 * stride must be injective; no truncation or silent omission of valid cells. */
export function createCollisionCellBudget():(r0:number,r1:number,c0:number,c1:number)=>void{
 let remaining=MAX_BUILD_REFERENCES;
 return (r0,r1,c0,c1)=>{
  if(![r0,r1,c0,c1].every(Number.isSafeInteger)||r0>r1||c0>c1||
   r0< -500000||r1>=500000||c0< -500000||c1>=500000)
   throw new RangeError('Unsafe collision cell rectangle');
  const count=(r1-r0+1)*(c1-c0+1);
  // Count primary collider-cell references; slab/cap secondary references are bounded by the same count.
  if(count>MAX_COLLIDER_CELLS||count>remaining)throw new RangeError('Collision index cell budget exceeded');
  remaining-=count;
 };
}
