/**
 * R248 stores the original chunk metre-per-degree metric on each resolved segment; no source dimension changes.
 * R247 tidal rivers now carry exact source-vertex bank profiles; renderer and terrain share endpoints.
 * R242 resolves local deeper bed constraints from the existing resident peer grid; no source or water-stage edits.
 * R241 waterwayJunctionOpenings.ts plans compatible wet contacts using resident grid and channelRoadClearance.ts; provisional stage and width. Tests waterway-junction-openings.ts; r241-waterway-junction-audit.md.
 * R233 supplies canal vertex grades to chunkChannelGeometry.ts for shared coping.
 * See tests/canal-bank-seams.ts and r233-audit.md.
 * src/planet/channelTopology.ts — L2 resolved surface channel sections and grid.
 * Extracted from ./chunkCorridorTopology.ts (sole consumer), R232. Owns per-build
 * bank geometry and lookup buckets. No road edits, rendering or elevation writes.
 * resolveChannelTopology uses the imports below plus the caller's WGS84 to
 * local east/south metre conversion and ASL sampler. Deterministic. Reject
 * covered drains, skip spans below 0.7 m, preserve nearest-ID tie breaks.
 * tests/canal-footbridge.ts, tests/canal-constraints.ts, r232-audit.md, CHANGELOG.md.
 * Implemented. Smoothed banks are estimates. Sampler failures propagate.
 */
import {channelJunctionBreaks,channelJunctionFoundationDepths} from './waterwayJunctionOpenings.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {resolveWaterwayRail} from '../world/waterwayRailPolicy.ts';
import {inlandRiverOffset} from '../world/inlandRiverDatum.ts';
import {channelWaterAsl} from '../world/channelTerrainProfile.ts';
import {isSubsurfaceWaterway} from '../world/subsurfaceWaterwayPolicy.ts';
import {reconstructWaterway} from '../world/reconstructionCorrections.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {classifyWaterway,pointToSegmentDist2D,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

export function resolveChannelTopology(chunk:NarcoChunkData,metersPerLat:number,metersPerLon:number,
 pipeline:ElevationSampler,toLocalRaw:(lat:number,lon:number)=>{east:number;south:number;elev:number;curveDrop:number}){
  // 1. Resolve all non-coastline waterway segments first with smoothed continuous bank elevations
  const waterwaySegments: ResolvedWaterwaySegment[] = [];
  for (const source of chunk.waterways) {
    const ww = reconstructWaterway(source);
    // Buried channels retain source identity but own no surface banks or covers.
    if (ww.kind === 'coastline' || ww.coords.length < 2 || isSubsurfaceWaterway(ww)) continue;
    const rail=resolveWaterwayRail(ww);
    const {kind, halfW} = classifyWaterway(ww);
    const waterAsl = channelWaterAsl(kind);

    // Sample local coordinates & raw bank elevations per vertex, then smooth along polyline
    // so adjacent canal wall segments never stair-step vertically.
    // Short drain spans allow targeted covers where a walkable corridor overlaps.
    const coords: [number,number][] = [ww.coords[0]];
    // Derive the datum once per original source node, before drain subdivision.
    const sourceOffsets=ww.coords.map(([lat,lon])=>inlandRiverOffset(lat,lon));
    const riverOffsets=[sourceOffsets[0]];
    for (let i=1;i<ww.coords.length;i++) {
      const [la,lo]=ww.coords[i-1], [lb,lob]=ww.coords[i];
      const n=kind==='drain' ? Math.max(1,Math.ceil(Math.hypot((lb-la)*metersPerLat,(lob-lo)*metersPerLon)/6)) : 1;
      for(let j=1;j<=n;j++){
        const t=j/n;
        coords.push([la+(lb-la)*t,lo+(lob-lo)*t]);
        riverOffsets.push(sourceOffsets[i-1]+(sourceOffsets[i]-sourceOffsets[i-1])*t);
      }
    }
    const wwVerts = coords.map(([lat, lon]) => ({
      lat,
      lon,
      loc: toLocalRaw(lat, lon),
    }));
    // Offsets share the exact original source segments with hydrology queries.
    const rawBankAsl: number[] = new Array(wwVerts.length).fill(1.40);
    for (let i = 0; i < wwVerts.length; i++) {
      if (kind === 'river') {
        rawBankAsl[i] = 1.40+riverOffsets[i];
        continue;
      }
      const prev = wwVerts[Math.max(0, i - 1)];
      const next = wwVerts[Math.min(wwVerts.length - 1, i + 1)];
      const dx = next.loc.east - prev.loc.east;
      const dz = next.loc.south - prev.loc.south;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      const v = wwVerts[i];
      const probe = Math.max(
        pipeline.sampleElevation(
          v.lat - (nz * (halfW + 3.5)) / metersPerLat,
          v.lon + (nx * (halfW + 3.5)) / metersPerLon
        ),
        pipeline.sampleElevation(
          v.lat + (nz * (halfW + 3.5)) / metersPerLat,
          v.lon - (nx * (halfW + 3.5)) / metersPerLon
        )
      );
      const offset=riverOffsets[i],localProbe=probe-offset;
      rawBankAsl[i] = offset+(kind === 'drain' ? Math.max(0.32, Math.min(2.22, localProbe)) : Math.max(1.36, Math.min(2.22, localProbe > 0.8 ? localProbe + 0.12 : 1.44)));
    }

    // Smooth freeboard, not absolute bank height: an inland stage change must
    // never pull a neighboring bank top below its own water surface.
    let smoothedBank = rawBankAsl.map((height,i)=>height-riverOffsets[i]);
    for (let pass = 0; pass < 2; pass++) {
      const nextArr = [...smoothedBank];
      for (let i = 1; i < smoothedBank.length - 1; i++) {
        nextArr[i] = smoothedBank[i - 1] * 0.25 + smoothedBank[i] * 0.5 + smoothedBank[i + 1] * 0.25;
      }
      smoothedBank = nextArr;
    }
    smoothedBank=smoothedBank.map((height,i)=>height+riverOffsets[i]);

    for (let i = 0; i < wwVerts.length - 1; i++) {
      const va = wwVerts[i];
      const vb = wwVerts[i + 1];
      const dx = vb.loc.east - va.loc.east;
      const dz = vb.loc.south - va.loc.south;
      const len = Math.hypot(dx, dz);
      if (len < 0.7) continue;
      const ux = dx / len;
      const uz = dz / len;
      const nx = -uz;
      const nz = ux;
      const mx = (va.loc.east + vb.loc.east) * 0.5;
      const mz = (va.loc.south + vb.loc.south) * 0.5;
      const curveDrop = (mx * mx + mz * mz) / (2.0 * WGS84_MEAN_RADIUS);
      const bankTopAsl = (smoothedBank[i] + smoothedBank[i + 1]) * 0.5;

      const elevated=riverOffsets[i]>0||riverOffsets[i+1]>0;
      const startAsl=waterAsl+riverOffsets[i],endAsl=waterAsl+riverOffsets[i+1];
      waterwaySegments.push({
        waterwayId: ww.id,
        constructionMetric:{metersPerLat,metersPerLon},
        kind,
        drainEnclosure:kind==='drain'?ww.enclosure?.kind:undefined,
        a: {e: va.loc.east, s: va.loc.south, lat: va.lat, lon: va.lon, elev: va.loc.elev},
        b: {e: vb.loc.east, s: vb.loc.south, lat: vb.lat, lon: vb.lon, elev: vb.loc.elev},
        len,
        ux,
        uz,
        nx,
        nz,
        halfW,
        waterY: (startAsl+endAsl)*.5 - curveDrop,
        ...(elevated?{inlandRiver:{startAsl,endAsl,startWaterY:startAsl-va.loc.curveDrop,endWaterY:endAsl-vb.loc.curveDrop}}:{}),
        // Every retained river/canal and elevated segment uses shared vertex grades,
        // rather than independent midpoint curvature at a joint.
        ...(elevated||kind==='canal'||kind==='river'?{bankProfile:{startTopY:smoothedBank[i]-va.loc.curveDrop,
          endTopY:smoothedBank[i+1]-vb.loc.curveDrop,startTopAsl:smoothedBank[i],endTopAsl:smoothedBank[i+1]}}:{}),
        bankTopY: bankTopAsl - curveDrop,
        bankTopAsl,
        curveDrop,
        crossingBreaks: [],bankBreaks:{left:[],right:[]},rail,
      });
    }
  }

  // Spatial hash over waterwaySegments for O(1) crossing & proximity queries
  const WATER_CELL = 32.0;
  const waterwayGrid = new Map<string, ResolvedWaterwaySegment[]>();
  for (let i = 0; i < waterwaySegments.length; i++) {
    const w = waterwaySegments[i];
    const pad = w.halfW + 8.0;
    const gx0 = Math.floor((Math.min(w.a.e, w.b.e) - pad) / WATER_CELL);
    const gx1 = Math.floor((Math.max(w.a.e, w.b.e) + pad) / WATER_CELL);
    const gz0 = Math.floor((Math.min(w.a.s, w.b.s) - pad) / WATER_CELL);
    const gz1 = Math.floor((Math.max(w.a.s, w.b.s) + pad) / WATER_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = `${gx}_${gz}`;
        let arr = waterwayGrid.get(k);
        if (!arr) {
          arr = [];
          waterwayGrid.set(k, arr);
        }
        arr.push(w);
      }
    }
  }

  // Use the existing metric grid as a broad phase, including non-rendering peer owners.
  for(const s of waterwaySegments){
    if(s.kind==='drain')continue;
    const peers=new Set<ResolvedWaterwaySegment>();
    const pad=s.halfW+bankWallWidth(s)+.14;
    for(let x=Math.floor((Math.min(s.a.e,s.b.e)-pad)/WATER_CELL);x<=Math.floor((Math.max(s.a.e,s.b.e)+pad)/WATER_CELL);x++){
      for(let z=Math.floor((Math.min(s.a.s,s.b.s)-pad)/WATER_CELL);z<=Math.floor((Math.max(s.a.s,s.b.s)+pad)/WATER_CELL);z++){
        for(const p of waterwayGrid.get(`${x}_${z}`)??[])peers.add(p);
      }
    }
    const neighbours=[...peers],width=bankWallWidth(s);
    s.waterwayJunctionBreaks=channelJunctionBreaks(s,neighbours,width);
    s.junctionFoundationDepths=channelJunctionFoundationDepths(s,neighbours,width);
  }

  const findNearestWaterway = (e: number, s: number): ResolvedWaterwaySegment | null => {
    const bucket = waterwayGrid.get(`${Math.floor(e / WATER_CELL)}_${Math.floor(s / WATER_CELL)}`);
    if (!bucket) return null;
    // Select the nearest qualifying centreline, not insertion-order first match.
    let nearest:ResolvedWaterwaySegment|null=null;
    let nearestDist=Infinity;
    for (let i = 0; i < bucket.length; i++) {
      const w = bucket[i];
      const {dist} = pointToSegmentDist2D(e, s, w.a.e, w.a.s, w.b.e, w.b.s);
      if (dist <= w.halfW + 2.4 && (dist<nearestDist || (dist===nearestDist && nearest!==null && w.waterwayId<nearest.waterwayId))) {nearest=w;nearestDist=dist;}
    }
    return nearest;
  };

  return {waterwaySegments,waterwayGrid,WATER_CELL,findNearestWaterway};
}
