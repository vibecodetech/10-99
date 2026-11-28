/**
 * Purpose: sample mapped bridge polylines and calculate continuous deck edges.
 * Responsibility: pure local geometry; no mesh allocation or collision registration.
 * Dependencies: source road and bridge context types.
 * Invariants: original vertices retained; no geographic network requests.
 * Limitation: local tangent-plane approximation.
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
  let maxGroundAsl = -999;
  let minGroundAsl = 999;

  if(road.coords.length<2)return {pts,totalLen,maxGroundAsl,minGroundAsl};
  // Preserve original vertices; densify only pedestrian paths for continuous ramp profiles.
  const coords:[number,number][]=[road.coords[0]];
  for(let i=1;i<road.coords.length;i++){
    const a=road.coords[i-1],b=road.coords[i],x=toLocal(a[0],a[1]),y=toLocal(b[0],b[1]);
    const n=Math.max(1,Math.ceil(Math.hypot(y.east-x.east,y.south-x.south)/maxSegmentM));
    for(let j=1;j<=n;j++)coords.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  for(let i=0;i<coords.length;i++){
    const [lat,lon]=coords[i];
    const loc = toLocal(lat, lon);
    if (i > 0) {
      const prev = pts[pts.length - 1];
      const seg = Math.hypot(loc.east - prev.e, loc.south - prev.s);
      if (seg < 0.35) continue;
      totalLen += seg;
    }
    if (loc.rawElev > maxGroundAsl) maxGroundAsl = loc.rawElev;
    if (loc.rawElev < minGroundAsl) minGroundAsl = loc.rawElev;
    pts.push({
      e: loc.east,
      s: loc.south,
      groundY: loc.elev,
      rawGroundAsl: loc.rawElev,
      curveDrop: loc.curveDrop,
      deckY: loc.elev,
      deckAsl: loc.rawElev,
      arcM: totalLen,
      lat,
      lon,
    });
  }
  return {pts, totalLen, maxGroundAsl, minGroundAsl};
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

export function sampleSpanPoint(pts: SpanPoint[], arcM: number): SpanPoint {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (arcM >= a.arcM && arcM <= b.arcM) {
      const t = (arcM - a.arcM) / Math.max(0.001, b.arcM - a.arcM);
      return {
        e: a.e + (b.e - a.e) * t, s: a.s + (b.s - a.s) * t,
        groundY: a.groundY + (b.groundY - a.groundY) * t,
        rawGroundAsl: a.rawGroundAsl + (b.rawGroundAsl - a.rawGroundAsl) * t,
        curveDrop: a.curveDrop + (b.curveDrop - a.curveDrop) * t,
        deckY: a.deckY + (b.deckY - a.deckY) * t, deckAsl: a.deckAsl + (b.deckAsl - a.deckAsl) * t,
        arcM, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t,
      };
    }
  }
  return pts[pts.length - 1];
}

export function sampleSpanTangent(pts: SpanPoint[], arcM: number): {dx: number; dz: number} {
  for (let i = 0; i < pts.length - 1; i++) {
    if (arcM >= pts[i].arcM && arcM <= pts[i + 1].arcM) {
      const dx = pts[i + 1].e - pts[i].e, dz = pts[i + 1].s - pts[i].s, l = Math.hypot(dx, dz) || 1;
      return {dx: dx / l, dz: dz / l};
    }
  }
  return {dx: 1, dz: 0};
}
