/**
 * File: src/planet/roadCurveFillets.ts — bounded tangent arcs at gentle source bends.
 * L3 topology; owns no mesh, elevation, source data or network state.
 * Depends on no modules; consumer chunkCorridorTopology.ts; tests/path-curve-continuity.ts.
 * Public tangentFillet. Local east/south metres, angles radians. Deterministic.
 * Preserve endpoints and protected shared nodes in caller; reject tight turns,
 * insufficient radius, short legs and >0.50m departure from source polyline.
 * Source geometry unchanged. Provisional fit, not surveyed alignment or junction flare.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.56-alpha. Candidate.
 */
type Point={e:number;s:number};
export function tangentFillet(a:Point,b:Point,c:Point,minRadius:number):Point[]|null{
 const la=Math.hypot(b.e-a.e,b.s-a.s),lb=Math.hypot(c.e-b.e,c.s-b.s);
 if(!Number.isFinite(minRadius)||minRadius<=0)throw RangeError('Invalid curve radius');
 if(la<4||lb<4)return null;
 const ux=(b.e-a.e)/la,uz=(b.s-a.s)/la,vx=(c.e-b.e)/lb,vz=(c.s-b.s)/lb;
 const turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz),angle=Math.abs(turn);
 // Distinguish sampled sweeping bends from intentional sharp corners.
 if(angle<Math.PI/18||angle>Math.PI*40/180)return null;
 const tan=Math.tan(angle/2),sec=1/Math.cos(angle/2);
 const r=Math.min(16,.35*Math.min(la,lb)/tan,.5/(sec-1));
 if(r<minRadius)return null;
 const trim=r*tan,sign=Math.sign(turn),start={e:b.e-ux*trim,s:b.s-uz*trim};
 const center={e:start.e-uz*sign*r,s:start.s+ux*sign*r};
 const theta=Math.atan2(start.s-center.s,start.e-center.e);
 // Chord-error bound, maximum 12 pieces per original vertex. Curves have
 // enough inner offset radius to avoid inverted sidewalk and road edges.
 const n=Math.max(3,Math.min(12,Math.ceil(angle/(2*Math.acos(1-.015/r)))));
 return Array.from({length:n+1},(_,i)=>({e:center.e+r*Math.cos(theta+turn*i/n),s:center.s+r*Math.sin(theta+turn*i/n)}));
}
