/** File: src/planet/medianLanePaint.ts — canonical finite lane separator strips.
 * L3 numeric geometry; no source edits or mesh ownership. Consumes certified
 * lane counts/intervals and unextended canonical boundary sections. Emits
 * exactly N-1 separators using the existing whole-way dash phase. Caller
 * clips/drapes the resulting triangles against the actual emitted top.
 * Certified finite approach separators may survive a broad roundabout-zone
 * flag only outside the actual clipped core. Legacy paint stays excluded.
 * No unsupported lane paint, inferred survey or GPU validation.
 * Tests median-lane-paint.ts. */
import {roadDashIntervals} from './roadDashIntervals.ts';
import {medianLaneSeparatorFractions} from './medianLaneReconstruction.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
/** Bounded paint quads; caller supplies original trimmed station windows. */
export function medianLanePaintQuads(a:{left:P;right:P},b:{left:P;right:P},length:number,count:number,intervals:readonly (readonly [number,number])[],start:number,end:number,arcStart:number):RoadSurfaceQuad[]{
 if(![length,start,end,arcStart].every(Number.isFinite)||length<=0||start<0||end>length||end<start||arcStart<0)throw RangeError('Invalid median lane paint station');
 const fractions=medianLaneSeparatorFractions(count),out:RoadSurfaceQuad[]=[];
 const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
 const edge=(s:number,f:number,side:number):P=>{const l=mix(a.left,b.left,s/length),r=mix(a.right,b.right,s/length),w=Math.hypot(r.x-l.x,r.z-l.z);if(w<=.22||!Number.isFinite(w))throw Error('Invalid lane paint section');const p=mix(l,r,f+side*.11/w);return {...p,y:p.y+.018};};
 const sorted=intervals.map(([x,y])=>{if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y>1||y<=x)throw RangeError('Invalid certified lane paint interval');return [x,y] as [number,number];}).sort((x,y)=>x[0]-y[0]);
 const merged:[number,number][]=[];for(const [x,y] of sorted){const last=merged.at(-1);if(last&&x<=last[1])last[1]=Math.max(last[1],y);else merged.push([x,y]);}
 for(const [x,y] of merged){const lo=Math.max(start,x*length),hi=Math.min(end,y*length);if(hi<=lo)continue;
  // Exact legacy 3.8m dash / 3.4m gap phase, bounded by certified station windows.
  for(const [u,v] of roadDashIntervals(lo,hi,arcStart,3.8,3.4)){
   for(const f of fractions)out.push([edge(u,f,-1),edge(u,f,1),edge(v,f,1),edge(v,f,-1)]);
  }
 }
 return out;
}
/** Preserve the existing continuous edge line policy on variable-width spans.
 * Both paint edges interpolate in the same unextended pavement cross-section. */
export function medianLaneEdgePaintQuads(a:{left:P;right:P},b:{left:P;right:P},length:number,start:number,end:number):RoadSurfaceQuad[]{
 if(![length,start,end].every(Number.isFinite)||length<=0||start<0||end>length||end<start)throw RangeError('Invalid median edge paint station');
 if(end-start<=1e-6)return [];
 const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
 const at=(s:number,left:boolean)=>{
  const l=mix(a.left,b.left,s/length),r=mix(a.right,b.right,s/length),w=Math.hypot(r.x-l.x,r.z-l.z);
  if(!Number.isFinite(w)||w<.94)return null;
  const p=(d:number)=>{const q=mix(l,r,d/w);return {...q,y:q.y+.018};};
  return left?[p(.25),p(.47)] as const:[p(w-.47),p(w-.25)] as const;
 };
 const result:RoadSurfaceQuad[]=[];
 for(const left of [true,false]){const u=at(start,left),v=at(end,left);if(u&&v)result.push([u[0],u[1],v[1],v[0]]);}
 return result;
}

/** Only the certified separator branch can bypass a coarse approach flag.
 * Circulating pavement and spans with actual core clipping remain excluded. */
export function allowsCertifiedApproachSeparators(inZone:boolean,isRing:boolean,hasCoreClip:boolean,count:number,intervals:readonly (readonly [number,number])[]):boolean{
 return inZone&&!isRing&&!hasCoreClip&&Number.isSafeInteger(count)&&count>=2&&count<=16&&intervals.length>0;
}
