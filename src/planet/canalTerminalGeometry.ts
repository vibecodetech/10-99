/**
 * R241 rejects observed transverse terminals at compatible open-water connections; shared contract in chunkCorridorTypes.ts. See r241-waterway-junction-audit.md.
 * R233 align terminal top with channelTopology.ts vertex grade. See tests/princess-margaret-terminal.ts, r233-audit.md and CHANGELOG.md.
 * File: src/planet/canalTerminalGeometry.ts — observed finite canal end.
 * L3 physical geometry only; caller owns buffers and collision arrays.
 * Depends on princessMargaretCorridorEvidence.ts, waterwayRailPolicy.ts,
 * channelTerrainProfile.ts, channelRoadClearance.ts, chunkSlopedBeam.ts,
 * roadSurfaceTriangles.ts, physicalMetalRailing.ts, corridor/collision types.
 * Consumer chunkChannelGeometry.ts. Public emitObservedCanalTerminal.
 * SI metres, WGS84 degrees, local curvature-adjusted Y. Deterministic no IO.
 * Preserve existing wet footprint and actual mapped end. Honor transverse
 * and bank road clearance; emit no terminal where current clearance is unresolved.
 * End retaining concrete, coping top and yellow rail share physical bounds.
 * Non-responsibilities: surveyed wall/rounded island shape, hydraulic closure,
 * terrain editing, road widening, trees or unobserved ends.
 * Tests princess-margaret-terminal.ts; recording-audit-register.md;
 * CHANGELOG v0.1.51. Provisional candidate, not visual acceptance.
 */
import {observedPrincessMargaretTerminal} from '../world/princessMargaretCorridorEvidence.ts';
import {railForSegment} from '../world/waterwayRailPolicy.ts';
import {channelBedAsl} from '../world/channelTerrainProfile.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import {createRoadSurfaceProjector,createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
import {emitPhysicalMetalRailing} from './physicalMetalRailing.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';
type Context={bankBuf:PosNormUvBuf;railBuf:PosNormUvBuf;barriers:BarrierSegmentCollider[];
 promenadeStrips:SurfaceStripCollider[];metersPerLat:number;metersPerLon:number};
export function emitObservedCanalTerminal(seg:ResolvedWaterwaySegment,c:Context):boolean{
 if(seg.kind!=='canal'||seg.drainCover||seg.inlandRiver||seg.waterwayJunctionBreaks?.endOpen)return false;
 const end=observedPrincessMargaretTerminal(seg.waterwayId,seg.b.lat,seg.b.lon)?seg.b:null;
 const rail=railForSegment(seg);
 if(!end||rail?.finish!=='yellow'||rail.side!=='both')return false;
 const width=bankWallWidth(seg),margin=(width+.15)/seg.len;
 // Do not place a transverse wall or railing over an active crossing or
 // a conflicting bank/road boundary. This retains unresolved gaps honestly.
 const cuts=[...seg.crossingBreaks,...(seg.bankBreaks?.left??[]),...(seg.bankBreaks?.right??[])];
 if(cuts.some(([a,b])=>b>a&&b>=1-margin))return false;
 const off=seg.halfW+width*.45,bed=channelBedAsl(seg.kind)-seg.curveDrop-.05,topY=(seg.bankProfile?.endTopY??seg.bankTopY)+.12;
 const height=topY-bed;
 if(!Number.isFinite(height)||height<=0)throw Error('Invalid terminal wall height '+seg.waterwayId);
 const lat=end.lat+end.s/c.metersPerLat,lon=end.lon-end.e/c.metersPerLon;
 const vertex=createRoadSurfaceVertexProjector(lat,lon,c.metersPerLat,c.metersPerLon);
 const project=createRoadSurfaceProjector(lat,lon,c.metersPerLat,c.metersPerLon);
 // Use exactly the side-bank center offset, no additional channel widening.
 const point=(side:number,y:number)=>({x:end.e+side*seg.nx*off,y,z:end.s+side*seg.nz*off});
 const a=point(-1,topY),b=point(1,topY);
 const top=emitSlopedBeam(c.bankBuf,{...a,y:(topY+bed)/2},{...b,y:(topY+bed)/2},width,height);
 if(!top)throw Error('Degenerate observed canal terminal '+seg.waterwayId);
 const ga=vertex(a),gb=vertex(b),ba=vertex({...a,y:bed}),bb=vertex({...b,y:bed});
 // Exact top triangles, not idealized disk/rectangle support; this is
 // narrow coping rather than a general-purpose pedestrian spawn location.
 c.promenadeStrips.push({lat1:ga[0],lon1:ga[1],lat2:gb[0],lon2:gb[1],halfWidthM:width/2,
  startElevM:ga[2],endElevM:gb[2],kind:'sidewalk',roadName:'Observed canal terminal coping',roadWidthM:width,
  triangles:project(...top),excludeFromSpawn:true});
 c.barriers.push({lat1:ba[0],lon1:ba[1],lat2:bb[0],lon2:bb[1],baseElevM:ba[2],endBaseElevM:bb[2],
  topElevM:ga[2],endTopElevM:gb[2],thicknessM:width,kind:'seawall'});
 emitPhysicalMetalRailing(c.railBuf,c.barriers,{a:{...a,lat:ga[0],lon:ga[1],asl:ga[2]},b:{...b,lat:gb[0],lon:gb[1],asl:gb[2]},heightM:rail.heightM,postSpacingM:rail.postSpacingM});
 return true;
}
