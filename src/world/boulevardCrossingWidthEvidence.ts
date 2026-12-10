/**
 * File: src/world/boulevardCrossingWidthEvidence.ts — guarded archive width.
 * L2-derived evidence interpretation; no source edit, survey, mesh or IO.
 * Depends on worldRegistryTypes.ts; consumer roadDimensionPolicy.ts.
 * Public archivedBoulevardCrossingWidth. WGS84 degrees, metres. Deterministic.
 * The exact transverse connector w_553386734 joins two opposing boulevard
 * ways at its source endpoints. Its persisted width estimate is 4m, not
 * a verified two-lane 8.4m primary carriageway. Preserve the actual vehicle
 * opening while preventing unsupported class-minimum expansion.
 * Explicit width/lane or changed source geometry invalidates this overlay.
 * Tests civil-finish-paint.ts; knowledge recording-audit-register.md;
 * CHANGELOG v0.1.100-alpha candidate.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
export function archivedBoulevardCrossingWidth(r:NarcoRoad):number|null{
 if(r.id!=='w_553386734'||r.name!=='Central American Boulevard'||r.highway!=='primary'||r.surface!=='asphalt'||
  r.bridge||r.width!==4||r.widthEvidence||r.lanes!==undefined||r.oneway!==undefined||r.coords.length!==2)return null;
 const [a,b]=r.coords;
 // Exact unchanged archive coordinates, not a proximity or road-name guess.
 return a[0]===17.502474&&a[1]===-88.19751&&b[0]===17.502231&&b[1]===-88.197746?4:null;
}
