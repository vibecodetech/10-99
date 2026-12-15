/**
 * File: src/planet/oceanPatchFootprint.ts — mapped ocean patch admission and extent.
 * L3 presentation policy; owns finite tangent-frame validation and disc scale.
 * No water classification, collision, geometry allocation, external IO or state.
 * Dependencies: none. Consumers: oceanSystem.ts, sceneWaterHandoff.ts.
 * Exports: OceanPatchFootprint, OceanPatchExtent, resolveOceanPatchExtent,
 * resolveProductionOceanPatchExtent, OCEAN_RADIAL_SEGMENTS, OCEAN_BASE_RADIUS_M.
 * Coordinates: origin-relative ECEF metres, unit geodetic up/east/south.
 * The outer polygon encloses the admitted tangent circle; no camera-altitude
 * dependency for the calm mapped surface. Retired patches own no ocean disc.
 * Invalid active frames fail explicitly before material or visibility changes.
 * Does not change geographic eligibility or certify GPU/shoreline parity.
 * Tests: tests/ocean-patch-footprint.ts; KB artifacts/r225-ocean-audit.md;
 * R229 shares production dimensions and preflight with frame and warmup;
 * artifacts/r229-admission-audit.md. R227 deployed; R229 staged.
 */
// Production mesh dimensions are owned here so preflight and rendering cannot
// drift to different capacity limits. Rings affect sampling, not clip extent.
export const OCEAN_RADIAL_SEGMENTS=104;
export const OCEAN_BASE_RADIUS_M=58_000;

interface Vec3 {readonly x:number;readonly y:number;readonly z:number}
export interface OceanPatchFootprint {
  readonly center:Vec3|null;
  readonly radius:number;
  readonly up?:Vec3;
  readonly channelMask?:{readonly texture:unknown;readonly east:Vec3;readonly south:Vec3;readonly spanM:number};
}
export interface OceanPatchExtent {readonly radiusScale:number;readonly outerRadiusM:number}
const finite=(v:Vec3|undefined|null):v is Vec3=>Boolean(v&&[v.x,v.y,v.z].every(Number.isFinite));
const dot=(a:Vec3,b:Vec3):number=>a.x*b.x+a.y*b.y+a.z*b.z;
const unit=(v:Vec3|undefined):v is Vec3=>finite(v)&&Math.abs(dot(v,v)-1)<=1e-6;

/** Resolve the live patch before publishing any renderer state. */
export function resolveOceanPatchExtent(patch:OceanPatchFootprint,baseRadiusM:number,sectors:number):OceanPatchExtent|null {
  // The same finite radius contract as the terrain cutout; invalid input must
  // never silently appear to be an ordinary retired patch.
  if(!Number.isFinite(patch.radius)||patch.radius<0)throw new RangeError('Invalid mapped ocean radius');
  if(!Number.isFinite(baseRadiusM)||baseRadiusM<=0||!Number.isSafeInteger(sectors)||sectors<3)
    throw new RangeError('Invalid ocean disc dimensions');
  if(patch.radius<=1)return null;
  const {center,up,channelMask}=patch;
  if(!finite(center)||!unit(up))throw new RangeError('Invalid mapped ocean frame');
  // The visible channel raster uses the published tangent basis. A corrupt
  // mask must not admit water over its channels by producing invalid UVs.
  if(channelMask){
    const {east,south,spanM,texture}=channelMask;
    if(!unit(east)||!unit(south)||!Number.isFinite(spanM)||spanM<=0||texture==null||
       Math.abs(dot(east,up))>1e-6||Math.abs(dot(south,up))>1e-6||Math.abs(dot(east,south))>1e-6)
      throw new RangeError('Invalid mapped ocean channel mask');
  }
  // A regular polygon's apothem is R*cos(pi/n). Add a metre of conservative
  // coverage beyond the clip so the polygon never truncates the intended disc.
  const outerRadiusM=(patch.radius+1)/Math.cos(Math.PI/sectors);
  const radiusScale=outerRadiusM/baseRadiusM;
  if(!Number.isFinite(radiusScale)||radiusScale<=0||radiusScale>1)
    throw new RangeError('Mapped ocean patch exceeds local disc capacity');
  return {outerRadiusM,radiusScale};
}

/** Use exactly the production tessellation contract at every admission boundary. */
export function resolveProductionOceanPatchExtent(patch:OceanPatchFootprint):OceanPatchExtent|null {
  return resolveOceanPatchExtent(patch,OCEAN_BASE_RADIUS_M,OCEAN_RADIAL_SEGMENTS);
}
