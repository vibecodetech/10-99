/**
 * R242 exports side-specific deeper peer bed constraints derived from the same finite junction reservations. No new wall across water. See r242-terrain-integrity-audit.md.
 * src/planet/waterwayJunctionOpenings.ts — L3 finite open-water boundary plan.
 * Owns deterministic local east/south metre rectangle clipping and station cuts.
 * Consumers: channelTopology.ts (bank reservations), chunkUrbanPropsBuilder.ts
 * (coastal seawall/promenade openings), tests/waterway-junction-openings.ts.
 * Depends on roadCrossingIntervals.ts; no mesh, IO, source mutation, survey,
 * hydraulic simulation, bridge inference or cross-chunk residence ownership.
 * Stage compatibility is provisional (0.25 m); covered/ordinary drains and
 * elevated coast connections are excluded. Finite source widths are preserved.
 * Square segment footprints are conservative at mitered corners. Invalid
 * inputs throw; zero-length contact cannot reserve a longitudinal span.
 * R241 candidate; see artifacts/r241-waterway-junction-audit.md, CHANGELOG.md.
 */
import {channelBedAsl,channelWaterAsl} from '../world/channelTerrainProfile.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';

type Point={e:number;s:number};
type Line={a:Point;b:Point};
export type WaterwayFootprint=Line&{waterwayId:string;kind:'river'|'canal'|'drain';halfW:number;waterY:number;curveDrop:number;inlandRiver?:{startAsl:number;endAsl:number};drainCover?:unknown};
type Interval=[number,number];
type StationPoint=[number,number];

// Project a finite wet rectangle into the owner's station/normal coordinates.
// Clip the full polygon, not a centreline or an infinite axis extension.
export function footprintStationCut(owner:Line,peer:WaterwayFootprint,minOffset:number,maxOffset:number):Interval|null{
 const dx=owner.b.e-owner.a.e,dz=owner.b.s-owner.a.s,len=Math.hypot(dx,dz);
 const px=peer.b.e-peer.a.e,pz=peer.b.s-peer.a.s,plen=Math.hypot(px,pz);
 if(![owner.a.e,owner.a.s,peer.a.e,peer.a.s,len,plen,peer.halfW,minOffset,maxOffset].every(Number.isFinite)||peer.halfW<=0||maxOffset<minOffset)throw RangeError('Invalid water boundary footprint');
 if(len<1e-6||plen<1e-6)return null;
 const ux=dx/len,uz=dz/len,nx=-pz/plen*peer.halfW,nz=px/plen*peer.halfW;
 const project=(p:Point,side:number):StationPoint=>{
  const x=p.e+side*nx-owner.a.e,z=p.s+side*nz-owner.a.s;
  return [x*ux+z*uz,-x*uz+z*ux];
 };
 let ring=[project(peer.a,-1),project(peer.a,1),project(peer.b,1),project(peer.b,-1)];
 // Sutherland-Hodgman half-plane clipping retains the actual finite corners.
 // Tiny numerical roundoff at a shared source node is not a geographic buffer.
 const clip=(axis:0|1,bound:number,sign:number)=>{
  const out:StationPoint[]=[];
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],da=sign*(a[axis]-bound),db=sign*(b[axis]-bound);
   const insideA=da>=-1e-8,insideB=db>=-1e-8;
   if(insideA)out.push(a);
   if(insideA!==insideB){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  ring=out;
 };
 clip(0,0,1);clip(0,len,-1);clip(1,minOffset,1);clip(1,maxOffset,-1);
 if(!ring.length)return null;
 const lo=Math.max(0,Math.min(...ring.map(p=>p[0]))),hi=Math.min(len,Math.max(...ring.map(p=>p[0])));
 return hi-lo>1e-6?[lo/len,hi/len]:null;
}

// Only known surface river/canal ribbons participate. A drain may be covered
// or pipe-connected, which is insufficient evidence to remove a retaining wall.
const openWater=(s:WaterwayFootprint)=>s.kind!=='drain'&&!s.drainCover;
const stage=(s:WaterwayFootprint)=>s.inlandRiver?(s.inlandRiver.startAsl+s.inlandRiver.endAsl)/2:s.waterY+s.curveDrop;
const compatible=(a:WaterwayFootprint,b:WaterwayFootprint)=>Math.abs(stage(a)-stage(b))<=.25;

/** Reserve each bank independently only where a distinct compatible wet
 * ribbon contacts the owner's wet ribbon. Retain all dry/parallel banks. */
export function channelJunctionBreaks(s:WaterwayFootprint,peers:readonly WaterwayFootprint[],wallWidth:number){
 if(!Number.isFinite(wallWidth)||wallWidth<=0)throw RangeError('Invalid water boundary wall width');
 const left:Interval[]=[],right:Interval[]=[];
 if(!openWater(s))return {left,right,endOpen:false};
 let endOpen=false;
 for(const p of peers){
  if(p===s||p.waterwayId===s.waterwayId||!openWater(p)||!compatible(s,p))continue;
  // Exact connected endpoints can prevent a transverse terminal even when
  // collinear wet ribbons touch only at the end plane.
  if(Math.hypot(s.b.e-p.a.e,s.b.s-p.a.s)<1e-6||Math.hypot(s.b.e-p.b.e,s.b.s-p.b.s)<1e-6)endOpen=true;
  const wet=footprintStationCut(s,p,-s.halfW,s.halfW);
  if(!wet)continue;
  if(wet[1]>=1-1e-8)endOpen=true;
  // The coping is widest. Its finite footprint also bounds the foundation
  // and rail, so all physical layers reserve the same opening.
  const center=s.halfW+.45*wallWidth,half=(wallWidth+.14)/2;
  const l=footprintStationCut(s,p,-center-half,-center+half);
  const r=footprintStationCut(s,p,center-half,center+half);
  if(l)left.push(l);
  if(r)right.push(r);
 }
 return {left,right,endOpen};
}

export type JunctionFoundationCut=Readonly<{lo:number;hi:number;bedAsl:number}>;
/** Reuse the exact R241 openings. Only a deeper compatible wet peer can
 * deepen the retained foundation on the corresponding side. */
export function channelJunctionFoundationDepths(s:WaterwayFootprint,peers:readonly WaterwayFootprint[],wallWidth:number){
 const left:JunctionFoundationCut[]=[],right:JunctionFoundationCut[]=[];
 const bed=stage(s)+channelBedAsl(s.kind)-channelWaterAsl(s.kind);
 for(const p of peers){
  if(p===s||p.waterwayId===s.waterwayId||!openWater(p)||!compatible(s,p))continue;
  const peerBed=stage(p)+channelBedAsl(p.kind)-channelWaterAsl(p.kind);
  if(peerBed>=bed)continue;
  const cuts=channelJunctionBreaks(s,[p],wallWidth);
  for(const [lo,hi] of cuts.left)left.push({lo,hi,bedAsl:peerBed});
  for(const [lo,hi] of cuts.right)right.push({lo,hi,bedAsl:peerBed});
 }
 return {left,right};
}

/** Reserve the full seawall/foundation/promenade footprint only at a mapped
 * tidal channel that contacts the shoreline itself. Sea is positive normal.
 * The inland promenade reaches 3.05 m; foundation reaches 1.425 m seaward.
 * No location IDs or arbitrary source-width changes. */
export function coastalWaterOpenSpans(coast:Line,peers:readonly WaterwayFootprint[]):Interval[]{
 const cuts:Interval[]=[];
 for(const p of peers){
  if(!openWater(p)||p.inlandRiver||Math.abs(stage(p)-.04)>.25)continue;
  // One side of a split coastline may touch only at the shared source node.
  // Its finite promenade still intrudes into water, so admit that exact node.
  const shared=[coast.a,coast.b].some(a=>[p.a,p.b].some(b=>Math.hypot(a.e-b.e,a.s-b.s)<1e-6));
  if(!shared&&!footprintStationCut(coast,p,0,0))continue;
  const cut=footprintStationCut(coast,p,-3.05,1.425);
  if(cut)cuts.push(cut);
 }
 return pedestrianOpenSpans(cuts);
}
