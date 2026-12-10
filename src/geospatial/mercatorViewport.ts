/**
 * File: src/geospatial/mercatorViewport.ts — immutable per-frame 2D viewport projection.
 * Purpose: reuse centre projection and wrap span across all vertices of a map draw.
 * Responsibilities: screen projection in existing Web Mercator display coordinates.
 * Non-responsibilities: 3D physical scaling, source geometry, culling, map interaction.
 * Layer: UI projection; closure owns only immutable viewport parameters.
 * Depends on mercatorMath.ts; consumer ui/internalMapRenderer.ts.
 * Public: prepareMercatorViewport. Units: degrees, zoom, canvas pixels, DPR.
 * Deterministic; preserves existing wrap and projection exactly, no external IO.
 * Tests: tests/terrain-atlas-query-parity.ts; knowledge recording-audit-register.md.
 * Status: implemented candidate; real frame-time acceptance pending.
 */
import {latLonToWorldPixel} from './mercatorMath.ts';

/** Prepare invariant projection inputs once; retain exact per-point projection and wrap. */
export function prepareMercatorViewport(centerLat:number,centerLon:number,zoom:number,w:number,h:number,dpr:number):(lat:number,lon:number)=>[number,number] {
  const c=latLonToWorldPixel(centerLat,centerLon,zoom);
  const worldSpan=256*Math.pow(2,zoom);
  return (lat,lon)=>{
    const p=latLonToWorldPixel(lat,lon,zoom);
    let dx=p.x-c.x;
    // Nearest wrapped copy at the antimeridian, unchanged from the previous renderer.
    if(dx>worldSpan*.5)dx-=worldSpan;
    if(dx< -worldSpan*.5)dx+=worldSpan;
    return [w*.5+dx*dpr,h*.5+(p.y-c.y)*dpr];
  };
}
