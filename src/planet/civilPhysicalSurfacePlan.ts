/**
 * File: src/planet/civilPhysicalSurfacePlan.ts — native area vertical admission.
 * L3 pure planning; transient grade and material decisions only. Depends on
 * civilAreaPartition.ts, civilConstructionPlan.ts, civilRefugeGrade.ts and
 * civilFootprintGeometry.ts. Consumer pending native surface adapter.
 * Public prepareCivilPhysicalCells, CivilAreaGrade, CivilRefugeControl.
 * East/up/south metres. Caller supplies provenance-bearing grade and material
 * decisions. No synthetic fallback when height or material is missing; return
 * blocking issues and no partial replacement plan. Explicit estimated grade
 * is permitted only as an identified decision, never as surveyed accuracy.
 * Deterministic; no source/terrain changes, IO or runtime emission.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import type {CivilAreaPartition} from './civilAreaPartition.ts';
import type {CivilAreaPlan} from './civilConstructionPlan.ts';
import {gradeCivilRefuge,type CivilGradedCell,type CivilRefugeGrade} from './civilRefugeGrade.ts';
import type {CivilXZ} from './civilFootprintGeometry.ts';
export type CivilGradeBasis={basis:'measured'|'source-derived'|'estimated';reference:string};
export type CivilAreaGrade=CivilGradeBasis&{heightAt:(p:CivilXZ)=>number;material:string;wallMaterial:string|null};
export type CivilRefugeControl=CivilGradeBasis&{grade:CivilRefugeGrade;material:string;wallMaterial:string|null};
export type CivilPhysicalPlan={cells:CivilGradedCell[];issues:{id:string;reason:string}[];decisions:Map<string,CivilGradeBasis>};
/** Validate the entire local partition before replacing any legacy surface.
 * Incomplete grade evidence is not permission to discard existing pavement. */
export function prepareCivilPhysicalCells(partition:CivilAreaPartition,
 areaGrade:(source:CivilAreaPlan)=>CivilAreaGrade|null,
 refugeGrade:(pathId:string,island:CivilAreaPlan)=>CivilRefugeControl|null):CivilPhysicalPlan{
 const cells:CivilGradedCell[]=[],issues:CivilPhysicalPlan['issues']=[],decisions=new Map<string,CivilGradeBasis>();
 const areaControls=new Map<string,CivilAreaGrade|null>(),refugeControls=new Map<string,CivilRefugeControl|null>();
 const record=(key:string,g:CivilGradeBasis&{material:string})=>{
  if(!g.reference.trim()||!g.material.trim()||!['measured','source-derived','estimated'].includes(g.basis))throw Error('Invalid civil physical grade provenance '+key);
  decisions.set(key,{basis:g.basis,reference:g.reference});
 };
 for(const c of partition.surfaces){
  const id=c.source.id;
  if(!areaControls.has(id)){
   const grade=areaGrade(c.source);areaControls.set(id,grade);
   if(!grade)issues.push({id,reason:'native area grade or material not resolved'});else record(id,grade);
  }
  const grade=areaControls.get(id);if(!grade)continue;
  const role=c.source.role==='vehicle'?'road':c.source.role==='pedestrian'?'sidewalk':'median';
  cells.push({sourceId:id,role,material:grade.material,wallMaterial:grade.wallMaterial,ring:c.ring,heightAt:grade.heightAt});
 }
 for(const c of partition.refuges){
  // A refuge can pass through different islands; grade controls are scoped
  // to this exact pair, not reused across unrelated carriageway approaches.
  const key=c.pathId+'@'+c.island.id;
  if(!refugeControls.has(key)){
   const g=refugeGrade(c.pathId,c.island);refugeControls.set(key,g);
   if(!g)issues.push({id:key,reason:'refuge approach and ramp grade unresolved'});else record(key,g);
  }
  const g=refugeControls.get(key);if(!g)continue;
  cells.push(...gradeCivilRefuge(key,[c.ring],g.material,g.wallMaterial,g.grade));
 }
 return {cells:issues.length?[]:cells,issues,decisions};
}
