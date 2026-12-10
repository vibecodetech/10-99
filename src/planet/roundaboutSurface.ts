/**
 * File: src/planet/roundaboutSurface.ts — circular road and exact island support.
 * L3 geometry; caller owns buffers and registry. Depends on meshQuadBuffer.ts,
 * roadSurfaceTriangles.ts, chunkCorridorTypes.ts, worldCollisionSystem.ts,
 * pedestrianDeckSupport.ts. Consumer chunkRoadBuilder.ts.
 * Local metres and WGS84 degrees; deterministic bounded tessellation.
 * Source road IDs on strips preserve stitched-ring paint association;
 * civilCrossingMesh.ts consumer, native-crossing-ladder.ts regression.
 * Road top/support share annular quads; island support reads actual upward faces.
 * No survey, approach widening, navigation or terrain mutation.
 * v0.1.96 compact paved core emits one nondegenerate triangle per sector;
 * no invented island, radial overlapping strips or analytic disk support.
 * Tests roundabout-curves.ts; world-reconstruction.md; CHANGELOG v0.1.55.
 */
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
import {createRoadSurfaceVertexProjector,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
export function emitCircularCarriageway(buf:PosNormUvBuf,strips:SurfaceStripCollider[],rb:RoundaboutEnvelope,name:string,lat:number,lon:number,my:number,mx:number){
 const plan=rb.curve;if(!plan?.circular)throw Error('Missing circular plan');
 const inner=plan.innerRadiusM,outer=plan.outerRadiusM,mid=(inner+outer)/2;
 const project=createRoadSurfaceProjector(lat,lon,my,mx),vertex=createRoadSurfaceVertexProjector(lat,lon,my,mx);
 const point=(radius:number,angle:number)=>({x:rb.info.cx+radius*Math.cos(angle),y:rb.ringLocalY,z:rb.info.cz+radius*Math.sin(angle)});
 for(let i=0;i<plan.segments;i++){
  const a=i*2*Math.PI/plan.segments,b=(i+1)*2*Math.PI/plan.segments;
  const q=[point(inner,b),point(outer,b),point(outer,a),point(inner,a)] as const;
  const [u,v,w,t]=q;
  // A compact paved core has no inner edge: emit exactly one triangle,
  // not a zero-width annular quad with a degenerate second face. Planar
  // UVs avoid repeated radial texture wedges across the compact pavement.
  if(plan.compactPaved){for(const p of [u,v,w]){buf.pos.push(p.x,p.y,p.z);buf.norm.push(0,1,0);buf.uv.push(p.x/8,p.z/8);}}
  else pushQuadUV(buf,u.x,u.y,u.z,v.x,v.y,v.z,w.x,w.y,w.z,t.x,t.y,t.z,0,i*mid*2*Math.PI/plan.segments/8,1,(i+1)*mid*2*Math.PI/plan.segments/8);
  // Outer skirt follows the same chords; vertical faces confer no support.
  pushQuadUV(buf,w.x,w.y-.3,w.z,w.x,w.y,w.z,v.x,v.y,v.z,v.x,v.y-.3,v.z);
  const p=vertex(point(mid,a)),r=vertex(point(mid,b));
  strips.push({lat1:p[0],lon1:p[1],lat2:r[0],lon2:r[1],halfWidthM:(outer-inner)/2,startElevM:p[2],endElevM:r[2],kind:'roundabout',sourceRoadIds:rb.sourceRoadIds??[rb.roadId],roadName:name,roadWidthM:outer-inner,triangles:plan.compactPaved?[[vertex(u),vertex(v),vertex(w)]]:project(...q)});
 }
}
/** Read exact upward-facing island triangles, including dome height. */
export function islandSupportTriangles(parts:readonly {buf:PosNormUvBuf;start:number}[],lat:number,lon:number,my:number,mx:number):DeckTriangle[]{
 const project=createRoadSurfaceVertexProjector(lat,lon,my,mx),out:DeckTriangle[]=[];
 for(const {buf,start} of parts)for(let i=start;i<buf.pos.length;i+=9){
  const p=(k:number)=>({x:buf.pos[i+k],y:buf.pos[i+k+1],z:buf.pos[i+k+2]});
  const a=p(0),b=p(3),c=p(6);
  if((b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)>1e-8)out.push([project(a),project(b),project(c)]);
 }
 if(!out.length)throw Error('Island emitted no upward support');
 return out;
}
