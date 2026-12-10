/**
 * File: src/planet/horizontalCollisionResolution.ts — finite horizontal contacts.
 * Purpose: resolve one requested player step against active registered barriers
 * and solid building footprints. Responsibilities: shared cell coverage, height
 * clipping, global first finite entry, two-pass recovery, normals and evidence.
 * Non-responsibilities: index construction, activation, terrain support,
 * velocity integration, source geometry, full 3D CCD or browser state.
 * L3 query; registry owns bundles and evidence, function updates only evidence.
 * Depends on localWgs84Metric.ts, firstBarrierEntry.ts, gradedBarrierContact.ts, collisionCellCoverage.ts,
 * collisionFootprintMath.ts, buildingRoofSupport.ts, worldCollisionIndex.ts and
 * worldCollisionTypes.ts (types), horizontalContactEvidence.ts (type).
 * Consumer worldCollisionSystem.ts; public resolveHorizontalContact. WGS84
 * degrees, local EN metres and ASL; first entry independent of candidate order.
 * Invariants: bounded <4.5m sweep, actual finite barriers, no duplicate cell
 * barrier application, original height tolerances and polygon semantics retained.
 * R43: clip a graded face to the actual vertical overlap before sweeping it;
 * preserve query-radius coverage on destination-only correction passes.
 * R44: evaluate all finite entering contacts before changing the requested path.
 * Limits: no within-step residual sliding, destination polygon pushout and
 * ordered initial-overlap recovery; no vertical CCD; long teleports not swept.
 * Tests tests/ordered-barrier-entry.ts, tests/graded-barrier-sweep.ts, finite-barrier-radius-coverage.ts,
 * finite-barrier-sweep.ts, finite-short-barrier-contact.ts,
 * geodetic-bridge-traversal.ts, building-openings.ts, building-foundation-continuity.ts;
 * knowledge consolidated-repair-working.md, geodesy-physics.md; CHANGELOG.md.
 * Status: R44 candidate; no owner/browser acceptance.
 */
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {gradedBarrierContact} from './gradedBarrierContact.ts';
import {firstBarrierEntry} from './firstBarrierEntry.ts';
import {CELL_LAT,CELL_LON,packCellKey,horizontalBarrierCellKeys} from './collisionCellCoverage.ts';
import {isPointInPolygonDeg} from './collisionFootprintMath.ts';
import {roofVolumeTopAt} from './buildingRoofSupport.ts';
import type {IndexedChunk} from './worldCollisionIndex.ts';
import type {HorizontalResolveResult} from './worldCollisionTypes.ts';
import type {ContactEvidenceStore} from './horizontalContactEvidence.ts';

/** Resolve using the registry's current active geometry without owning it. */
export function resolveHorizontalContact(indexed:ReadonlyMap<string,IndexedChunk>,
  activeChunkIds:ReadonlySet<string>,contactEvidence:ContactEvidenceStore,
  fromLat:number,fromLon:number,toLat:number,toLon:number,altM:number,radiusM:number):HorizontalResolveResult {
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(toLat);
    let curLat = toLat;
    let curLon = toLon;
    let blocked = false;
    let hitKind: HorizontalResolveResult['hitKind'] = null;
    let lastNx = 0;
    let lastNy = 0;

    const charFootY = altM + 0.14;
    const charHeadY = altM + 1.68;
    const stepDist=Math.hypot((toLon-fromLon)*mPerLon,(toLat-fromLat)*mPerLat);

    // Arbitrate analytic entry and inward initial-overlap admission on the
    // original requested step across every active chunk. Sequential
    // destination edits previously hid nearer walls.
    const entry=stepDist<4.5?firstBarrierEntry(indexed,activeChunkIds,fromLat,fromLon,toLat,toLon,
      mPerLat,mPerLon,charFootY,charHeadY,radiusM):null;
    if(entry){
      curLat=entry.lat;curLon=entry.lon;blocked=true;hitKind=entry.bar.kind;
      lastNx=entry.contact.nx;lastNy=entry.contact.ny;
      contactEvidence.record({chunkId:entry.chunkId,kind:entry.bar.kind,source:'barrier segment',
        lat:curLat,lon:curLon,altM,baseM:entry.contact.baseM,topM:entry.contact.topM});
    }

    for (let pass = 0; pass < 2; pass++) {
      let passHit = false;
      const cellKey = packCellKey(Math.floor(curLat / CELL_LAT), Math.floor(curLon / CELL_LON));
      // A selected entry stopped on the approach path (or at an initially
      // overlapping start). Only recover destination overlaps afterward. Without an entry retain legacy initial
      // penetration/centerline recovery (not a general multi-overlap solver).
      const sweep=!entry&&pass===0&&stepDist<4.5;
      // Indexed bounds already reserve 1.2m. A larger query radius needs
      // an explicit extra halo; ordinary avatar steps normally use one cell.
      const extra=Math.max(0,radiusM-1.2);
      // Destination-only queries (including long relocation and correction
      // passes) still need their full physical radius at cell seams.
      const barrierKeys=sweep||extra>0?horizontalBarrierCellKeys(sweep?fromLat:curLat,
        sweep?fromLon:curLon,curLat,curLon,extra/mPerLat,extra/mPerLon):[cellKey];

      for (const id of activeChunkIds) {
        const entry = indexed.get(id);
        if (!entry) continue;
        const cell = entry.cells.get(cellKey);
        // A. Finite barriers: collect every short-step cell once. A barrier
        // indexed in multiple cells must not be applied repeatedly. If the
        // bounded angular enumeration declines, use the registered chunk set.
        const bars=barrierKeys===null?entry.bundle.barriers:barrierKeys.length===1?
          entry.cells.get(barrierKeys[0])?.barriers??[]:
          [...new Set(barrierKeys.flatMap(key=>entry.cells.get(key)?.barriers??[]))];
        for (const bar of bars) {
          if(charHeadY<Math.min(bar.baseElevM,bar.endBaseElevM??bar.baseElevM)||charFootY>Math.max(bar.topElevM,bar.endTopElevM??bar.topElevM))continue;

          const ax = (bar.lon1 - curLon) * mPerLon;
          const ay = (bar.lat1 - curLat) * mPerLat;
          const bx = (bar.lon2 - curLon) * mPerLon;
          const by = (bar.lat2 - curLat) * mPerLat;
          // Resolve finite contacts in metres. The original projected-endpoint
          // plane test could use a different intersection than the actual step.
          const fromX=(fromLon-curLon)*mPerLon,fromY=(fromLat-curLat)*mPerLat;
          // Admit the entire relevant height interval before the sweep.
          // Rejecting the first low/overhead hit would otherwise hide a later
          // physically occupied part of the same graded wall or railing.
          const contact=gradedBarrierContact(bar,charFootY,charHeadY,ax,ay,bx,by,fromX,fromY,
            radiusM+bar.thicknessM*.5,sweep);
          if(!contact)continue;
          const {baseM:base,topM:top}=contact;
          contactEvidence.record({chunkId:id,kind:bar.kind,source:'barrier segment',lat:curLat,lon:curLon,altM,baseM:base,topM:top});
          blocked=true;passHit=true;hitKind=bar.kind;
          // A swept contact uses its actual stop offset, while its physical
          // normal remains available to the character velocity projection.
          curLon+=(contact.correctionX??contact.nx*contact.push)/mPerLon;
          curLat+=(contact.correctionY??contact.ny*contact.push)/mPerLat;
          lastNx=contact.nx;lastNy=contact.ny;
        }

        // B. Solid 3D building polygon footprints retain destination contact.
        // Barrier-only cells need not contain a polygon candidate.
        if(!cell)continue;
        const bPadLat = (radiusM + 0.5) / mPerLat;
        const bPadLon = (radiusM + 0.5) / mPerLon;
        for (let i = 0; i < cell.buildings.length; i++) {
          const b = cell.buildings[i];
          if (charHeadY < b.baseElevM || charFootY > roofVolumeTopAt(b,curLat,curLon)) continue;
          if (
            curLat < b.minLat - bPadLat ||
            curLat > b.maxLat + bPadLat ||
            curLon < b.minLon - bPadLon ||
            curLon > b.maxLon + bPadLon
          ) {
            continue;
          }

          const ring = b.ring;
          const inside = isPointInPolygonDeg(curLat, curLon, ring);
          let bestDist = Infinity;
          let bestPushX = 0;
          let bestPushY = 0;

          for (let e = 0; e < ring.length; e++) {
            const p0 = ring[e];
            const p1 = ring[(e + 1) % ring.length];
            const ax = (p0[1] - curLon) * mPerLon;
            const ay = (p0[0] - curLat) * mPerLat;
            const dx = (p1[1] - p0[1]) * mPerLon;
            const dy = (p1[0] - p0[0]) * mPerLat;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 0.04) continue;

            const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
            const cx = ax + t * dx;
            const cy = ay + t * dy;
            const dist = Math.hypot(cx, cy);

            if (inside) {
              if (dist < bestDist) {
                bestDist = dist;
                if (dist > 1e-4) {
                  // Push from interior point outward across nearest edge
                  bestPushX = (cx / dist) * (dist + radiusM + 0.04);
                  bestPushY = (cy / dist) * (dist + radiusM + 0.04);
                } else {
                  const len = Math.sqrt(lenSq);
                  bestPushX = (dy / len) * (radiusM + 0.05);
                  bestPushY = (-dx / len) * (radiusM + 0.05);
                }
              }
            } else if (dist < radiusM) {
              blocked = true;
              passHit = true;
              hitKind = 'building';
              contactEvidence.record({chunkId:id,kind:'building',source:b.id+' '+b.name,lat:curLat,lon:curLon,altM,baseM:b.baseElevM,topM:roofVolumeTopAt(b,curLat,curLon)});
              let nx: number;
              let ny: number;
              if (dist > 1e-4) {
                // Vector from closest edge point toward player
                nx = -cx / dist;
                ny = -cy / dist;
              } else {
                const len = Math.sqrt(lenSq);
                nx = dy / len;
                ny = -dx / len;
              }
              const push = radiusM - dist + 0.015;
              curLon += (nx * push) / mPerLon;
              curLat += (ny * push) / mPerLat;
              lastNx = nx;
              lastNy = ny;
            }
          }

          if (inside && bestDist < Infinity) {
            blocked = true;
            passHit = true;
            hitKind = 'building';
            contactEvidence.record({chunkId:id,kind:'building',source:b.id+' '+b.name,lat:curLat,lon:curLon,altM,baseM:b.baseElevM,topM:roofVolumeTopAt(b,curLat,curLon)});
            curLon += bestPushX / mPerLon;
            curLat += bestPushY / mPerLat;
            const pl = Math.hypot(bestPushX, bestPushY) || 1;
            lastNx = bestPushX / pl;
            lastNy = bestPushY / pl;
          }
        }
      }

      if (!passHit) break;
    }

    return {
      latDeg: curLat,
      lonDeg: curLon,
      blocked,
      hitKind,
      normalEast: lastNx,
      normalNorth: lastNy,
    };
}
