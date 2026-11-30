/**
 * File: src/planet/junctionCornerApron.ts — finite roadway under curved curb returns.
 * L3 mesh/support emission; caller owns buffers and strips; no source mutation,
 * runtime IO, geometry residency or surveyed material boundaries.
 * Depends on sidewalkCornerPlan.ts, junctionGapGeometry.ts (index contract),
 * finitePolygonDifference.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * chunkCorridorTypes.ts, worldCollisionSystem.ts, pedestrianDeckSupport.ts.
 * Consumer chunkRoadBuilder.ts. Public emitJunctionCornerAprons.
 * Local east/up/south metres, WGS84 degrees and ASL. Deterministic.
 * Contract: fan between actual sharp road edge intersection and sampled curb
 * arc only; subtract existing ordinary mesh footprints; interpolate original
 * fan grade at clipped vertices. No overlapping residual disk; subsequent
 * junctionGapGeometry.ts indexes emitted road triangles. Mixed finish split
 * at nearest arc sample to angular midpoint is provisional, not surveyed.
 * Reject degenerate fragments, bounded subtraction; no broad road-road union,
 * road markings, ramps or terrain foundation. Tests junction-corner-apron.ts;
 * knowledge world-reconstruction.md/core-dependencies.md; CHANGELOG v0.1.70.
 * Status candidate, Cloudflare/owner validation pending.
 */
import {signedPolygonArea,subtractConvexPolygon,type XZ} from './finitePolygonDifference.ts';
import type {CornerPlan} from './sidewalkCornerPlan.ts';
import type {createJunctionGapIndex} from './junctionGapGeometry.ts';
import type {JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint,createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
type Triangle=readonly [RoadSurfacePoint,RoadSurfacePoint,RoadSurfacePoint];
type Finish=NonNullable<CornerPlan['apron']>['finishes'][number];
const cross=(a:XZ,b:XZ,c:XZ)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
/** Preserve the original fan's planar grade when polygon difference adds
 * vertices along the existing road/sidewalk edges. */
function interpolate(p:XZ,tri:Triangle):RoadSurfacePoint{
 const [a,b,c]=tri,det=cross(a,b,c),u=cross(a,p,c)/det,v=cross(a,b,p)/det;
 return {...p,y:a.y+u*(b.y-a.y)+v*(c.y-a.y)};
}
function overlaps(a:readonly XZ[],b:readonly XZ[]):boolean{
 return Math.min(...a.map(p=>p.x))<Math.max(...b.map(p=>p.x))&&Math.max(...a.map(p=>p.x))>Math.min(...b.map(p=>p.x))&&
 Math.min(...a.map(p=>p.z))<Math.max(...b.map(p=>p.z))&&Math.max(...a.map(p=>p.z))>Math.min(...b.map(p=>p.z));
}
/** Emit upward normals and register the same triangle vertices. */
function emitTop(buf:PosNormUvBuf,tri:Triangle,vertex:ReturnType<typeof createRoadSurfaceVertexProjector>):DeckTriangle|null{
 let [a,b,c]=tri;
 const area=cross(a,b,c);if(Math.abs(area)<=1e-9)return null;
 if(area>0)[b,c]=[c,b];
 const nx=(b.y-a.y)*(c.z-a.z)-(b.z-a.z)*(c.y-a.y),ny=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z),nz=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),n=Math.hypot(nx,ny,nz);
 if(!Number.isFinite(n)||n<=0)throw Error('Invalid corner apron normal');
 for(const p of [a,b,c]){buf.pos.push(p.x,p.y,p.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(p.x/8,p.z/8);}
 return [vertex(a),vertex(b),vertex(c)];
}
export function emitJunctionCornerAprons(corners:readonly CornerPlan[],nodes:ReadonlyMap<string,JunctionNodeInfo>,
 index:ReturnType<typeof createJunctionGapIndex>,buffer:(finish:Finish)=>PosNormUvBuf,strips:SurfaceStripCollider[],
 vertex:ReturnType<typeof createRoadSurfaceVertexProjector>):void{
 for(const corner of corners){
  const apron=corner.apron;if(!apron)continue;
  const node=nodes.get(apron.nodeKey);if(!node)throw Error('Missing corner junction '+apron.nodeKey);
  const blockers=index(node,apron.radiusM),triangles:DeckTriangle[]=[];
  // Each radial fan slice lies between the two straight road edges and the
  // exact curb boundary, not inside the sidewalk or in the landscaped sector.
  for(let i=1;i<corner.sections.length;i++){
   const tri:Triangle=[apron.sharp,corner.sections[i-1].inner,corner.sections[i].inner];
   if(Math.abs(signedPolygonArea(tri))<=1e-9)continue;
   let pieces:XZ[][]=[[...tri]];
   for(const blocker of blockers){
    if(!overlaps(tri,blocker))continue;
    pieces=pieces.flatMap(p=>overlaps(p,blocker)?subtractConvexPolygon(p,blocker):[p]);
    if(pieces.length>512)throw Error('Corner apron polygon budget exceeded '+corner.key);
    if(!pieces.length)break;
   }
   // Material seam is local to the wedge. Do not paint an entire concrete
   // intersection asphalt merely because the adjoining branch differs.
   const finish=apron.finishes[i<=Math.floor((corner.sections.length-1)/2)?0:1];
   for(const p of pieces)for(let j=1;j+1<p.length;j++){
    const top=emitTop(buffer(finish),[interpolate(p[0],tri),interpolate(p[j],tri),interpolate(p[j+1],tri)],vertex);
    if(top)triangles.push(top);
   }
  }
  if(!triangles.length)continue;
  const [lat1,lon1,startElevM]=vertex(apron.sharp),[lat2,lon2,endElevM]=vertex(corner.sections[Math.floor(corner.sections.length/2)].inner);
  // Exact triangle bounds/support govern the registry; the metadata radius
  // is conservative and never creates an analytic phantom surface.
  strips.push({lat1,lon1,lat2,lon2,startElevM,endElevM,halfWidthM:apron.radiusM,roadWidthM:apron.radiusM*2,
   kind:'road',roadName:'Curved junction apron',triangles});
 }
}
