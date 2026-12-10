/**
 * File: src/geodesy/customaryUnits.ts — international customary display units.
 * Pure geodesy presentation; no physics or source mutation, no IO.
 * Depends on none; consumers HUD, devDrawerView.ts, devDiagnosticsTab.ts,
 * routeParcelMeasurePanel.ts, tests/dimensional-inspection.ts.
 * Public constants and formatters; SI input, feet/miles/acres/mph output.
 * Nonfinite values explicitly unavailable. Exact international conversions.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
export const metresPerFoot=.3048;
export const metresPerMile=1609.344;
export const squareMetresPerAcre=43560*metresPerFoot**2;
export const formatFeet=(m:number)=>Number.isFinite(m)?(m/metresPerFoot).toFixed(2)+' ft ('+m.toFixed(2)+' m)':'Unavailable';
export const formatDistance=(m:number)=>!Number.isFinite(m)?'Unavailable':Math.abs(m)>=metresPerMile?(m/metresPerMile).toFixed(3)+' mi ('+m.toFixed(1)+' m)':formatFeet(m);
export const formatArea=(m2:number)=>Number.isFinite(m2)&&m2>=0?(m2/metresPerFoot**2).toFixed(1)+' sq ft · '+(m2/squareMetresPerAcre).toFixed(4)+' ac':'Unavailable';
export const formatMph=(mps:number)=>Number.isFinite(mps)?(mps*3600/metresPerMile).toFixed(1)+' mph':'Unavailable';
