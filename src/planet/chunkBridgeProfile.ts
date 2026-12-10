/**
 * File: src/planet/chunkBridgeProfile.ts — local bridge station and edge geometry.
 * L3 pure planning; no mesh allocation, source mutation, hydrology or IO.
 * Depends on ../world/worldRegistryTypes.ts and chunkBridgeBuilder.ts (types).
 * Consumers: chunkBridgeBuilder.ts, chunkPedestrianBridge.ts; tests/bridge-profile-range.ts.
 * Public SpanPoint, buildPolylinePoints, computeBridgeEdges, sampleSpanPoint,
 * sampleSpanTangent. Local east/south metres, geographic degrees, game height datum.
 * Deterministic, bounded station generation; source endpoints retained for valid spans.
 * Sub-0.35m intervals are coalesced, not independent structural spans; local tangent approximation.
 * R46: full-range extrema, finite input/size guards, exact terminal source coordinate.
 * R47: shared finite station lookup, exact endpoint tangent and bounded roundoff.
 * Failure: malformed or out-of-span station throws; too-short source returns fewer than two points.
 * Knowledge world-reconstruction.md, R46/R47 Master Register; CHANGELOG.md. Candidate.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {BridgeBuildContext} from './chunkBridgeBuilder.ts';
export interface SpanPoint {
  e: number;
  s: number;
  groundY: number;
  rawGroundAsl: number;
  curveDrop: number;
  deckY: number;
  deckAsl: number;
  arcM: number;
  lat: number;
  lon: number;
}

export function buildPolylinePoints(
  road: NarcoRoad,
  toLocal: BridgeBuildContext['toLocal'], maxSegmentM=Infinity
): {pts: SpanPoint[]; totalLen: number; maxGroundAsl: number; minGroundAsl: number} {
  const pts: SpanPoint[] = [];
  let totalLen = 0;
  let maxGroundAsl = -Infinity;
  let minGroundAsl = Infinity;
  if(!(maxSegmentM>0))throw RangeError('Invalid bridge station spacing');
  if(road.coords.length<2)return {pts,totalLen,maxGroundAsl,minGroundAsl};
  // Never accept nonfinite source coordinates or terrain as a structural datum.
  const checked=(lat:number,lon:number)=>{
    const loc=toLocal(lat,lon);
    if(![lat,lon,loc.east,loc.south,loc.elev,loc.rawElev,loc.curveDrop].every(Number.isFinite))
      throw RangeError('Nonfinite bridge station: '+road.id);
    return loc;
  };
  const coords:[number,number][]=[road.coords[0]];
  // Densify actual source intervals under a bounded work budget; exact native
  // vertices (including the terminal coordinate) are not reconstructed by rounding.
  for(let i=1;i<road.coords.length;i++){
    const a=road.coords[i-1],b=road.coords[i],x=checked(...a),y=checked(...b);
    const n=Math.max(1,Math.ceil(Math.hypot(y.east-x.east,y.south-x.south)/maxSegmentM));
    if(!Number.isSafeInteger(n)||coords.length+n>100_000)throw RangeError('Bridge station budget exceeded: '+road.id);
    for(let j=1;j<=n;j++)coords.push(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  for(let i=0;i<coords.length;i++){
    const [lat,lon]=coords[i],loc=checked(lat,lon);
    // Preserve the terminal source location instead of silently ending before
    // its connecting road. Coalesce a near-terminal preceding station only
    // where necessary, retaining the first source endpoint.
    if(i===coords.length-1)while(pts.length>1&&Math.hypot(loc.east-pts.at(-1)!.e,loc.south-pts.at(-1)!.s)<.35)pts.pop();
    if(pts.length&&Math.hypot(loc.east-pts.at(-1)!.e,loc.south-pts.at(-1)!.s)<.35)continue;
    pts.push({e:loc.east,s:loc.south,groundY:loc.elev,rawGroundAsl:loc.rawElev,
      curveDrop:loc.curveDrop,deckY:loc.elev,deckAsl:loc.rawElev,arcM:0,lat,lon});
  }
  // Recompute lengths and extrema from the final emitted station inventory,
  // with no arbitrary +/-999m sentinel clipping the full Earth range.
  for(let i=0;i<pts.length;i++){
    const p=pts[i];
    if(i)totalLen+=Math.hypot(p.e-pts[i-1].e,p.s-pts[i-1].s);
    p.arcM=totalLen;maxGroundAsl=Math.max(maxGroundAsl,p.rawGroundAsl);minGroundAsl=Math.min(minGroundAsl,p.rawGroundAsl);
  }
  return {pts,totalLen,maxGroundAsl,minGroundAsl};
}

export function computeBridgeEdges(
  pts: SpanPoint[],
  halfW: number,
  halfWidths?:readonly number[]
): {
  leftEdge: Array<{x: number; y: number; z: number}>;
  rightEdge: Array<{x: number; y: number; z: number}>;
} {
  const leftEdge: Array<{x: number; y: number; z: number}> = [];
  const rightEdge: Array<{x: number; y: number; z: number}> = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let tx = 0;
    let tz = 0;
    if (i > 0) {
      const dx = p.e - pts[i - 1].e;
      const dz = p.s - pts[i - 1].s;
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    if (i < pts.length - 1) {
      const dx = pts[i + 1].e - p.e;
      const dz = pts[i + 1].s - p.s;
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    const tl = Math.hypot(tx, tz) || 1;
    const nx = -(tz / tl);
    const nz = tx / tl;
    const w=halfWidths?.[i]??halfW;
    // For variable-width pedestrian landings, miter across the actual angle.
    const prev=i>0?pts[i-1]:null,next=i+1<pts.length?pts[i+1]:null;
    const seg=next??prev;
    const dot=seg?Math.abs(nx*(-(seg.s-p.s))+nz*(seg.e-p.e))/Math.max(.001,Math.hypot(seg.e-p.e,seg.s-p.s)):1;
    const width=halfWidths?w/Math.max(.75,dot):w;
    leftEdge.push({x:p.e-nx*width,y:p.deckY,z:p.s-nz*width});
    rightEdge.push({x:p.e+nx*width,y:p.deckY,z:p.s+nz*width});
  }
  return {leftEdge, rightEdge};
}

/** Select one actual segment for both point and tangent queries. A few ULPs
 * at a computed endpoint are normal; an out-of-span station is not. */
function resolveSpanStation(pts:readonly SpanPoint[],arcM:number):{a:SpanPoint;b:SpanPoint;t:number;station:number}{
  if(pts.length<2||!Number.isFinite(arcM))throw RangeError('Invalid bridge station query');
  const start=pts[0].arcM,end=pts[pts.length-1].arcM;
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw RangeError('Invalid bridge station range');
  const eps=16*Number.EPSILON*Math.max(1,Math.abs(start),Math.abs(end));
  if(arcM<start-eps||arcM>end+eps)throw RangeError('Bridge station outside span');
  const station=Math.max(start,Math.min(end,arcM));
  // The producer owns strictly increasing stations. Lower-bound search
  // preserves the preceding segment at an exact shared interior station.
  let lo=1,hi=pts.length-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(pts[mid].arcM<station)lo=mid+1;else hi=mid;}
  const a=pts[lo-1],b=pts[lo],len=b.arcM-a.arcM;
  if(!Number.isFinite(len)||len<=0||station<a.arcM||station>b.arcM)throw RangeError('Invalid bridge station segment');
  return {a,b,t:(station-a.arcM)/len,station};
}

/** Interpolate the physical source span, without substituting the far end. */
export function sampleSpanPoint(pts: SpanPoint[], arcM: number): SpanPoint {
  const {a,b,t,station}=resolveSpanStation(pts,arcM);
  // Retain exact native endpoint records, including their geographic datum.
  if(t===0)return {...a};if(t===1)return {...b};
  return {
    e: a.e + (b.e - a.e) * t, s: a.s + (b.s - a.s) * t,
    groundY: a.groundY + (b.groundY - a.groundY) * t,
    rawGroundAsl: a.rawGroundAsl + (b.rawGroundAsl - a.rawGroundAsl) * t,
    curveDrop: a.curveDrop + (b.curveDrop - a.curveDrop) * t,
    deckY: a.deckY + (b.deckY - a.deckY) * t, deckAsl: a.deckAsl + (b.deckAsl - a.deckAsl) * t,
    arcM:station, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t,
  };
}

/** Return the direction of that same finite physical span segment. */
export function sampleSpanTangent(pts: SpanPoint[], arcM: number): {dx: number; dz: number} {
  const {a,b}=resolveSpanStation(pts,arcM);
  const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||len<=0)throw RangeError('Degenerate bridge tangent');
  return {dx:dx/len,dz:dz/len};
}
