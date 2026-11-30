/**
 * File: src/planet/medianPairedEdgeFit.ts — bounded paired median edge fitting.
 * L3 pure local topology. Depends on medianRoadFootprint.ts, medianTaperProfile.ts,
 * chunkCorridorTypes.ts (types). Consumer medianVehicleOpenings.ts.
 * Public fitPairedMedianEdges; SI metres, WGS84 using caller's anchor metric.
 * Preserve source-station identity and grade; a small lateral conflict from
 * an actual defining carriageway narrows that side, rather than removing
 * the entire cross-section. Never extend original footprint. Any remaining
 * conflict is still processed by the ordinary vehicle-opening policy.
 * Requires exact same opponent at both source endpoints and explicit metric.
 * Reject centerline contact, unrelated roads, nonparallel approaches and
 * trim >0.5m per side (provisional limit). No survey, polygon union, IO,
 * mutation, or geometry ownership. Conservative whole-span trim may leave
 * some usable lateral area unfilled. Tests paired-median-edge-fit.ts;
 * knowledge recording-audit-register.md; v0.1.88 candidate.
 */
import {medianRoadOverlap,type RoadTopFootprint} from './medianRoadFootprint.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';

type Metric={metersPerLat:number;metersPerLon:number};
const MAX_TRIM=.5,CLEARANCE=.002;
/** Remove only bounded side penetration from the actual defining road pair. */
export function fitPairedMedianEdges(m:MedianStripSpec,roads:readonly RoadTopFootprint[],metric:Metric|undefined):MedianStripSpec{
 const a=m.startStation,b=m.endStation;
 if(!metric||!a||!b||a.opponentId!==b.opponentId||a.side!==b.side)return m;
 if(![metric.metersPerLat,metric.metersPerLon].every(x=>Number.isFinite(x)&&x>0))throw Error('Invalid median edge fit metric');
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 if(len<.05)return m;
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const h0=medianWidthAt(m,0)/2,h1=medianWidthAt(m,1)/2;
 let negative=0,positive=0;
 // Only the two provenanced carriageways can be treated as side edges.
 // A third road keeps its complete opening semantics even when parallel.
 for(const road of roads){
  if(road.roadId!==m.roadId&&road.roadId!==a.opponentId)continue;
  if(Math.abs((dx*road.ux+dz*road.uz)/len)<.92)continue;
  const overlap=medianRoadOverlap(m,road);if(!overlap)continue;
  const lo=Math.min(...overlap.map(p=>p.l)),hi=Math.max(...overlap.map(p=>p.l));
  const half=(t:number)=>h0+(h1-h0)*t;
  // Do not reinterpret a true crossing, or a collision near the center,
  // as a harmless edge encroachment.
  if(lo>=CLEARANCE)positive=Math.max(positive,...overlap.map(p=>half(p.t)-p.l+CLEARANCE));
  else if(hi<=-CLEARANCE)negative=Math.max(negative,...overlap.map(p=>half(p.t)+p.l+CLEARANCE));
 }
 if(negative>MAX_TRIM||positive>MAX_TRIM||negative+positive<=0)return m;
 const startWidthM=2*h0-negative-positive,endWidthM=2*h1-negative-positive;
 if(Math.min(startWidthM,endWidthM)<.45)return m;
 // Constant lateral offset + affine endpoint widths preserve a subset
 // of the original finite trapezoid, including its longitudinal stations.
 const shift=(negative-positive)/2,x=nx*shift,z=nz*shift;
 const fitted={...m,ax:m.ax+x,bx:m.bx+x,az:m.az+z,bz:m.bz+z,
  lat1:m.lat1-z/metric.metersPerLat,lat2:m.lat2-z/metric.metersPerLat,
  lon1:m.lon1+x/metric.metersPerLon,lon2:m.lon2+x/metric.metersPerLon,
  widthM:Math.max(startWidthM,endWidthM),taper:{startWidthM,endWidthM,nx,nz}};
 // Recheck the exact defining footprints. If numerical or geometric
 // ambiguity remains, retain the legacy cut rather than claiming clearance.
 for(const road of roads){
  if((road.roadId===m.roadId||road.roadId===a.opponentId)&&
   Math.abs((dx*road.ux+dz*road.uz)/len)>=.92&&medianRoadOverlap(fitted,road))return m;
 }
 return fitted;
}
