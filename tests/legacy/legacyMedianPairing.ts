/**
 * Historical regression fixture ONLY. Original v0.1.101 finite source-strip
 * inference moved out of production. Not imported by runtime code.
 * Depends on shared metric/types and historical median policy modules.
 * Consumers legacyCorridorTopology.ts and historical median fixtures.
 * Local metres/WGS84; mutates only supplied test edge arrays. Retained to
 * preserve original assertions, not as a fallback or visual acceptance.
 * CHANGELOG v0.1.102; recording-audit-register.md.
 */
import {pointToSegmentDist2D,type MedianStripSpec,type ResolvedRoadCorridor,type RoundaboutEnvelope} from '../../src/planet/chunkCorridorTypes.ts';
import {MedianSegmentIndex} from '../../src/planet/medianSegmentIndex.ts';
import {partitionMedianCandidates} from '../../src/planet/medianCandidatePartition.ts';
import {ownsRoundaboutCore} from '../../src/planet/roundaboutCurvePlan.ts';
import {canPairCarriageways,finiteMedianSpan,medianGradesCompatible} from '../../src/planet/medianPairPolicy.ts';
import {planWideningSpan,selectWideningSpans,WIDENING_GAP_LIMIT_M,type WideningCandidate} from '../../src/planet/medianWideningPolicy.ts';
import {canRetainMedianCandidate} from '../../src/planet/medianSpanLengthPolicy.ts';
export function resolveDualCarriagewayMedians(
  resolvedRoads: ResolvedRoadCorridor[],
  metersPerLat: number,
  metersPerLon: number,
  roundabouts:readonly RoundaboutEnvelope[]=[]
): MedianStripSpec[] {
  const medians:MedianStripSpec[]=[];
  const major=resolvedRoads.filter(r=>r.isMajor&&!r.roundabout&&!r.isFootway);
  // Rebuild transient paint provenance on every topology resolution; do
  // not infer traffic direction from a subsequent sidewalk/median cut.
  for(const r of major)r.pairedCarriagewayIntervals=Array.from({length:r.pts.length-1},()=>[]);
  const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
  // Index each opposing way once; the exact old AABB predicate and order
  // are preserved without visiting all its distant segments per query.
  const indexes=new Map<number,MedianSegmentIndex>();
  // Each pair is processed once for solid construction; both sides still
  // receive finite inner-sidewalk exclusions. No whole-segment overhang.
  for(let ai=0;ai<major.length;ai++)for(let bi=0;bi<major.length;bi++){
    const a=major[ai],b=major[bi];
    if(!canPairCarriageways(a.road,b.road))continue;
    const index=indexes.get(bi)??new MedianSegmentIndex(b.pts);indexes.set(bi,index);
    const candidates:WideningCandidate[]=[];
    for(let i=0;i<a.pts.length-1;i++){
      const p=a.pts[i],q=a.pts[i+1];
      const pad=a.halfW+b.halfW+WIDENING_GAP_LIMIT_M+1;
      for(const j of index.query(p,q,pad)){
        const u=b.pts[j],v=b.pts[j+1];
        // Explicit pedestrian-side evidence retains the legacy pairing policy.
        const tagged=Boolean(a.road.sidewalk||a.road.sidewalkLeft||a.road.sidewalkRight||b.road.sidewalk||b.road.sidewalkLeft||b.road.sidewalkRight);
        const legacy=tagged?finiteMedianSpan(p,q,u,v,a.halfW,b.halfW,a.road.oneway==='-1',b.road.oneway==='-1',.05):null;
        const plan=tagged?(legacy?{span:legacy,seed:true,expanded:false}:null):planWideningSpan(p,q,u,v,a.halfW,b.halfW,a.road.oneway==='-1',b.road.oneway==='-1',.05);
        if(!plan||!medianGradesCompatible(p,q,u,v,a.layerY,b.layerY,plan.span.lo,plan.span.hi))continue;
        candidates.push({i,j,...plan});
      }
    }
    // Establish same-pair finite continuity before changing sidewalk ownership.
    for(const {i,j,span,expanded} of partitionMedianCandidates(selectWideningSpans(candidates))){
        const p=a.pts[i],q=a.pts[i+1],u=b.pts[j],v=b.pts[j+1];
        const {lo,hi,side,width,offset,nx,nz}=span;
        // Accepted finite opposing-road pairing already verified grade and
        // direction. Record it even if a solid island is too narrow or cut.
        a.pairedCarriagewayIntervals![i].push([lo,hi]);
        const mode=side<0?a.leftEdgeMode:a.rightEdgeMode,breaks=side<0?a.leftSidewalkBreaks:a.rightSidewalkBreaks;
        // Inner pedestrian exclusion and solid island admission are different
        // decisions. A finite compatible opposing way can enter the ring zone
        // before its partner; skipping that pair leaked ordinary sidewalk slabs.
        // Keep zone modes untouched so measured-ring exterior restoration can
        // still recover legitimate unpaired tails using the same finite cuts.
        if(!a.segInRoundaboutZone[i]&&hi-lo>=.995)mode[i]='median';
        else breaks[i].push([lo,hi]);
        if(ai>=bi||width<.45)continue;
        // The shared finite emitted core, not the survey status alone,
        // permits an approach candidate to survive to exact obstacle clipping.
        if(a.segInRoundaboutZone[i]||b.segInRoundaboutZone[j]){
          const near=roundabouts.filter(rb=>Math.min(
            pointToSegmentDist2D(rb.info.cx,rb.info.cz,p.e,p.s,q.e,q.s).dist,
            pointToSegmentDist2D(rb.info.cx,rb.info.cz,u.e,u.s,v.e,v.s).dist
          )<=rb.exclusionRadiusM+Math.max(a.halfW,b.halfW));
          if(!near.length||near.some(rb=>!ownsRoundaboutCore(rb.curve)))continue;
        }
        const len=Math.hypot(q.e-p.e,q.s-p.s);
        // Preserve finite source subdivisions until the shared station join pass.
        const tiny=(hi-lo)*len<.25;
        if(!canRetainMedianCandidate((hi-lo)*len,true,tiny))continue;
        // Admitted finite tapers move the inferred median center, not roads.
        const at=(t:number,offset:number)=>({e:mix(p.e,q.e,t)+nx*offset,s:mix(p.s,q.s,t)+nz*offset,
         lat:mix(p.lat,q.lat,t)-nz*offset/metersPerLat,lon:mix(p.lon,q.lon,t)+nx*offset/metersPerLon,
         y:mix(p.y,q.y,t)+a.layerY+.12,asl:mix(p.rawElev,q.rawElev,t)+a.layerY+.12});
        const x=at(lo,span.taper?.startOffset??offset),y=at(hi,span.taper?.endOffset??offset);
        // Preserve the underlying carriageway station, even when the offset
        // median center moves at the boundary between paired spans.
        const station=(t:number)=>({opponentId:b.road.id,station:i+t,e:mix(p.e,q.e,t),s:mix(p.s,q.s,t),side,nx,nz});
        medians.push({roadId:a.road.id,...(tiny?{tinyContinuity:true}:{}),startStation:station(lo),endStation:station(hi),ax:x.e,az:x.s,bx:y.e,bz:y.s,lat1:x.lat,lon1:x.lon,lat2:y.lat,lon2:y.lon,
         widthM:span.taper?Math.max(span.taper.profile.startWidthM,span.taper.profile.endWidthM):width,
         ...(span.taper?{taper:span.taper.profile}:{}),...(expanded?{wideningDivider:true}:{}),yStart:x.y,yEnd:y.y,aslStart:x.asl,aslEnd:y.asl,roadName:`${a.road.name||'Boulevard'} Median`});
    }
  }
  return medians;
}
