/**
 * File: src/planet/canalMaskFootprint.ts — finite local channel mask footprint.
 * L3 pure raster geometry input, not terrain/collision/DEM or mesh ownership.
 * Depends on no modules. Consumer canalMaskSections.ts; tests/storey-mask-repair.ts.
 * Public canalMaskFootprint. Local east/south metres; half width is the resolved
 * visible wet ribbon width, not an extra bank clearance. No longitudinal or
 * lateral expansion into dry ground, including at road crossing gaps.
 * Deterministic, no IO; invalid dimensions throw, degenerate segment returns null.
 * Raster quantization and local chart/mesh tolerances remain; not a survey.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.48-alpha. Implemented.
 * R233 keeps this wet base exact. canalMaskSections.ts adds only existing
 * bank coverage. See tests/canal-bank-seams.ts and r233-audit.md.
 */
type Point=readonly [number,number];
export function canalMaskFootprint(ax:number,az:number,bx:number,bz:number,halfWidthM:number):readonly Point[]|null{
 if(![ax,az,bx,bz,halfWidthM].every(Number.isFinite)||halfWidthM<=0)throw RangeError('Invalid canal mask footprint');
 const len=Math.hypot(bx-ax,bz-az);
 if(len<.05)return null;
 // The mask must stop at the resolved water surface edge. Expanding it
 // into the bank can discard uncovered dry terrain near crossing/curb breaks.
 const nx=-(bz-az)/len*halfWidthM,nz=(bx-ax)/len*halfWidthM;
 return [[ax-nx,az-nz],[ax+nx,az+nz],[bx+nx,bz+nz],[bx-nx,bz-nz]];
}
