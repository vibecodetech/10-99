/**
 * R248 publishes finite ring discovery to localCanalMask.ts; existing boolean query retains early termination. See r248-breakline-audit.md.
 * R247 prevents an incident same-way segment's exterior fade cutting through retained land contact. True wet containment and other ways are not suppressed.
 * R246 retained contact suppresses only its own exterior bed fade; wet union remains authoritative. Separate contact boundary participates in refinement. See r246-bank-contact-audit.md.
 * R245 bedAt returns the maximum unitless source influence over finite ribbons.
 * Implemented. See tests/continuous-channel-terrain.ts and artifacts/r245-audit.md.
 * R242 uses indexed finite wet profiles and continuousChannelTerrain.ts to retain soil beneath beds; legacy hidden grade API remains for historical regression only. See r242-terrain-integrity-audit.md.
 * File: src/planet/canalTerrainGrade.ts — finite canal land-sheet grade field.
 * L3 deterministic construction; owns transient polygon index and grade query.
 * Consumers canalMaskSections.ts (section contract), localCanalMask.ts (index),
 * localEnvironment.ts (sample conversion), tests/canal-terrain-grade.ts.
 * R236 depends on terrainConstraintIntersection.ts and terrainBankTransition.ts; boundary query consumer
 * localCanalMask.ts. No IO, source mutation, GPU or physical water ownership.
 * Coordinates east/south metres, heights legacy ASL metres. Grade derives from
 * existing constructed bank endpoints, not a survey. Hidden masked vertices
 * use the grade directly; R236 permits a bounded dry bank transition.
 * No wet exterior reclassification; actual infrastructure seating retains priority.
 * Invalid geometry throws. Masked sections choose the nearest polygon,
 * then the lower grade on exact ties. Raster tolerance bounded by texel size.
 * R237 dry overlaps use normalized compact inverse-square weights and the
 * strongest envelope. Actual polygon contacts retain the lower tie rule.
 * Implemented. See tests/bank-transition-overlap.ts, CHANGELOG.md, r237-audit.md,
 * r235-audit.md, r236-audit.md, tests/canal-terrain-grade.ts,
 * tests/terrain-feature-refinement.ts. No GPU acceptance.
 */
import {BED_TRANSITION_M,channelBedConstraint,type BedProfile,type BedConstraint} from './continuousChannelTerrain.ts';
import {triangleTouchesRingBoundary,type ConstraintTriangle} from './terrainConstraintIntersection.ts';
import {BANK_TRANSITION_M,bankTransitionWeight,type BankGradeConstraint} from './terrainBankTransition.ts';
export type CanalGradePoint=readonly [number,number];
export type CanalGradeSection=Readonly<{
 ring:readonly CanalGradePoint[]; ax:number;az:number;bx:number;bz:number;
 startTopAsl:number;endTopAsl:number;
 /** Only actual open-span retaining concrete may shape exterior dry land. */
 bank?:true;
 /** Only actual finite wet ribbons supply a bed/stage profile. */
 bed?:BedProfile;
 /** Optional real source-way identity shared by its incident finite segments. */
 waterwayId?:string;
 /** Finite landward contact associated with precisely this wet profile. */
 retained?:Readonly<{owner:BedProfile;ring:readonly CanalGradePoint[]}>;
}>;
const CELL=16;
const SEATING_M=.08;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
/** Exact finite polygon distance, zero inside. The boundary itself is included. */
function distanceSquared(ring:readonly CanalGradePoint[],x:number,z:number):number{
 let inside=false,best=Infinity;
 for(let i=0;i<ring.length;i++){
  const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length];
  const u=c-a,v=d-b,len=u*u+v*v;
  const t=len?clamp(((x-a)*u+(z-b)*v)/len,0,1):0;
  best=Math.min(best,(x-a-t*u)**2+(z-b-t*v)**2);
  // Even-odd crossing, valid for either winding. No bounding-box-only admission.
  if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside;
 }
 return inside?0:best;
}
/** Bounded spatial index over the actual mask polygons, not a second canal width. */
export class CanalTerrainGradeField{
 private readonly cells=new Map<string,CanalGradeSection[]>();
 private readonly tolerance:number;
 private readonly halfM:number;
 constructor(sections:readonly CanalGradeSection[],halfM:number,pixels:number){
  if(!Number.isFinite(halfM)||halfM<=0||halfM>1000||!Number.isInteger(pixels)||pixels<1||pixels>2048)
   throw new RangeError('Invalid canal grade field extent');
  this.halfM=halfM;
  // A sampled vertex can be a full texel diagonal from the actual covered
  // part of an antialiased texel, not just its centre-to-corner distance.
  this.tolerance=2*halfM*Math.SQRT2/pixels+1e-6;
  const limit=Math.ceil(halfM/CELL);
  for(const s of sections){
   if(s.ring.length<3||![s.ax,s.az,s.bx,s.bz,s.startTopAsl,s.endTopAsl].every(Number.isFinite)||
     s.ring.some(p=>!p.every(Number.isFinite))||Math.hypot(s.bx-s.ax,s.bz-s.az)<.05)
    throw new RangeError('Invalid canal grade section');
   if(s.retained&&(!s.bank||s.retained.ring.length<3||s.retained.ring.some(p=>!p.every(Number.isFinite))))
    throw RangeError('Invalid retained bank contact');
   // Index the full contact independently of the narrower ocean mask.
   const points=s.retained?[...s.ring,...s.retained.ring]:s.ring;
   const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
   // Limit index membership to the resident patch. Far channels add no cells.
   if(s.bed&&(![s.bed.startStage,s.bed.endStage,s.bed.depth].every(Number.isFinite)||s.bed.depth<=0))throw RangeError('Invalid channel bed profile');
   const reach=Math.max(this.tolerance+(s.bank?BANK_TRANSITION_M:0),s.bed?BED_TRANSITION_M:0);
   const loX=Math.max(-limit,Math.floor((Math.min(...xs)-reach)/CELL));
   const hiX=Math.min(limit,Math.floor((Math.max(...xs)+reach)/CELL));
   const loZ=Math.max(-limit,Math.floor((Math.min(...zs)-reach)/CELL));
   const hiZ=Math.min(limit,Math.floor((Math.max(...zs)+reach)/CELL));
   for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++){
    const key=`${i}_${j}`,list=this.cells.get(key);
    if(list)list.push(s);else this.cells.set(key,[s]);
   }
  }
 }
 /** Reuse the grade index to discover finite edges independently of sampled labels.
  * A polygon may occur in several buckets; test each section once per triangle.
  * The bounded patch index makes an empty or remote constraint a cheap rejection. */
 touchesBoundary(t:ConstraintTriangle):boolean{
  return !this.boundaryRings(t).next().done;
 }
 /** Yield actual finite rings from the same resident index. The raster-only
  * bank ring also remains a discovery constraint for older callers. */
 *boundaryRings(t:ConstraintTriangle):Generator<readonly CanalGradePoint[]>{
  if(!t.every(p=>p.every(Number.isFinite)))throw new RangeError('Invalid terrain constraint query');
  const limit=Math.ceil(this.halfM/CELL);
  const xs=t.map(p=>p[0]),zs=t.map(p=>p[1]);
  const loX=Math.max(-limit,Math.floor(Math.min(...xs)/CELL)),hiX=Math.min(limit,Math.floor(Math.max(...xs)/CELL));
  const loZ=Math.max(-limit,Math.floor(Math.min(...zs)/CELL)),hiZ=Math.min(limit,Math.floor(Math.max(...zs)/CELL));
  const seen=new Set<CanalGradeSection>();
  for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++)for(const section of this.cells.get(`${i}_${j}`)??[]){
   if(seen.has(section))continue;
   seen.add(section);
   if(triangleTouchesRingBoundary(t,section.ring))yield section.ring;
   if(section.retained&&triangleTouchesRingBoundary(t,section.retained.ring))yield section.retained.ring;
  }
 }
 /** Return the constructed grade at a masked chart location, or null outside
  * all finite polygons. Caller must independently enforce the actual raster. */
 gradeAt(x:number,z:number):number|null{
  return this.contact(x,z,this.tolerance,false);
 }
 /** Evaluate the existing profile in the segment chart, clamping miter extensions
  * to their endpoint. The same seating offset applies to both query paths. */
 private target(s:CanalGradeSection,x:number,z:number):number{
  const dx=s.bx-s.ax,dz=s.bz-s.az;
  const t=clamp(((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz),0,1);
  return s.startTopAsl+(s.endTopAsl-s.startTopAsl)*t-SEATING_M;
 }
 /** Admit only finite patch queries. One cell already includes the full falloff. */
 private candidates(x:number,z:number):readonly CanalGradeSection[]{
  if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Invalid canal grade query');
  if(Math.abs(x)>this.halfM||Math.abs(z)>this.halfM)return [];
  return this.cells.get(`${Math.floor(x/CELL)}_${Math.floor(z/CELL)}`)??[];
 }
 /** Hidden raster samples use the nearest polygon. Exact wall contacts use
  * zero range and exclude wet ribbons. Neither may average distinct levels. */
 private contact(x:number,z:number,range:number,bankOnly:boolean):number|null{
  let best=range**2,grade:number|null=null;
  for(const s of this.candidates(x,z)){
   if(bankOnly&&!s.bank)continue;
   const distance=distanceSquared(s.ring,x,z);
   if(distance>best)continue;
   const value=this.target(s,x,z);
   // A lower exact tie prevents another wall from lifting the hidden sheet.
   if(distance<best||grade===null||value<grade){best=distance;grade=value;}
  }
  return grade;
 }
 /** Reconstruct continuous ground beneath the finite union, including junctions.
  * Choose the lowest applicable bed; wet classification comes only from a
  * containing ribbon, not from its exterior transition. */
 bedAt(x:number,z:number,raw:number):BedConstraint|null{
  if(!Number.isFinite(raw))throw RangeError('Invalid raw channel terrain');
  let elevation=raw,weight=0,stage=Infinity,found=false,inside=false;
  const candidates=this.candidates(x,z);
  // A surviving retaining bank terminates its own exterior bed fade.
  // A distinct overlapping wet ribbon remains authoritative, including
  // at a real junction. Identity is shared by the section producer.
  const protectedOwners=new Set<BedProfile>(),protectedWays=new Set<string>();
  for(const s of candidates)if(s.retained&&distanceSquared(s.retained.ring,x,z)===0){
   protectedOwners.add(s.retained.owner);
   if(s.waterwayId)protectedWays.add(s.waterwayId);
  }
  for(const s of candidates){
   if(!s.bed)continue;
   const dx=s.bx-s.ax,dz=s.bz-s.az;
   const t=clamp(((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz),0,1);
   const cut=channelBedConstraint(raw,s.bed,t,Math.sqrt(distanceSquared(s.ring,x,z)));
   // An adjacent segment of the same mapped way must not cut a dry
   // notch at its own joint. True wet containment always wins, even for
   // the same way; unrelated exterior constraints remain unchanged.
   if(!cut||(!cut.inside&&(protectedOwners.has(s.bed)||(s.waterwayId!==undefined&&protectedWays.has(s.waterwayId)))))continue;
   // Tightest source ceiling wins independently of stage and bed depth.
   // Max keeps duplicate or reordered ribbons from amplifying the cut.
   weight=Math.max(weight,cut.weight);
   found=true;elevation=Math.min(elevation,cut.elevation);
   if(cut.inside){inside=true;stage=Math.min(stage,cut.stage);}
  }
  return found?{elevation,weight,stage:inside?stage:0,inside}:null;
 }
 /** Blend all open walls in reach to avoid a grade step at their bisector.
  * Keep the strongest compact envelope so duplicate support cannot extend
  * the transition. The caller still excludes wet exterior and seats roads. */
 landTransitionAt(x:number,z:number):BankGradeConstraint|null{
  let weight=0,total=0,grade=0;
  const candidates=this.candidates(x,z);
  // Pin the dry contact to the same constructed bank grade across the
  // full finite landward strip. A wet source remains wet at the caller.
  let contact:number|null=null;
  for(const s of candidates)if(s.retained&&distanceSquared(s.retained.ring,x,z)===0){
   const value=this.target(s,x,z);
   contact=contact===null?value:Math.min(contact,value);
  }
  if(contact!==null)return {grade:contact,weight:1,retained:true};
  for(const section of candidates){
   // Wet ribbons and openings have no exterior retaining structure.
   if(!section.bank)continue;
   const squared=distanceSquared(section.ring,x,z);
   // On a polygon, honor the actual owner without a singular inverse distance.
   if(squared===0){
    const contact=this.contact(x,z,0,true);
    if(contact===null)throw Error('Lost bank contact');
    return {grade:contact,weight:1};
   }
   const influence=bankTransitionWeight(Math.sqrt(squared)-this.tolerance);
   if(influence<=0)continue;
   // Incremental mean avoids multiplying a large inverse area by ASL height.
   // Sub-nanometre floor is below the chart precision and prevents overflow.
   const mass=influence/Math.max(squared,1e-20);
   total+=mass;
   grade+=(this.target(section,x,z)-grade)*(mass/total);
   weight=Math.max(weight,influence);
  }
  return weight>0?{grade,weight}:null;
 }
}
/** Only a hidden construction vertex may carry the provisional land-sheet grade.
 * Its physical water classification remains owned by the ordinary source query. */
export function canalGradeSample<T extends {elevationMeters:number;isLand:boolean;waterSurfaceElevM?:number}>(sample:T,grade:number){
 if(!Number.isFinite(grade))throw new RangeError('Invalid canal terrain grade');
 return {...sample,elevationMeters:grade,isLand:true,waterSurfaceElevM:undefined,terrainCutout:true as const};
}
