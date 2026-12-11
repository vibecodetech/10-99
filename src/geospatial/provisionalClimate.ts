/**
 * File: src/geospatial/provisionalClimate.ts — continuous provisional humidity.
 * L2/L3 presentation input; owns estimated regional moisture, not DEM, coastline,
 * collision, measured climatology, satellite imagery or persistent state.
 * Depends on ./noise.ts (smoothstep); consumers biomeClassifier.ts and
 * tests/provisional-climate.ts. WGS84 degrees, dimensionless noise/moisture.
 * Deterministic; longitude periodic; finite latitude/noise required. Regional
 * centres and radii are approximate legacy climate hints, never source evidence.
 * Smooth compact envelopes replace rectangular membership jumps; overlapping
 * hints use the strongest dry/wet influence, not cumulative duplicate effects.
 * No network, acquisition, geometry changes or IO. KB r182-climate-audit.md;
 * CHANGELOG v0.1.142-alpha baseline. Status: candidate; visual acceptance open.
 */
import {smoothstep} from './noise.ts';

type ClimateHint=readonly [latDeg:number,lonDeg:number,latRadiusDeg:number,lonRadiusDeg:number,strength:number];
// Retain legacy approximate regional centres and amplitudes; these are not
// surveyed climate boundaries. Elliptical falloff removes axis-aligned edges.
const DRY:readonly ClimateHint[]=[
  [23,10,10,27,.65], [23.5,48.5,9.5,11.5,.65], [-22.5,-69.5,6.5,2.5,.65],
  [-24.5,130,6.5,12,.45], [29.5,-110.5,6.5,6.5,.45], [41.5,97,4.5,17,.45],
];
const WET:readonly ClimateHint[]=[
  [14,-85.5,7,8.5,.35], [-4,-62,10,14,.35], [0,21.5,6,9.5,.35],
];

/** Compute the strongest bounded hint without a discontinuous region switch. */
function strongestHint(lat:number,lon:number,hints:readonly ClimateHint[]):number {
  let strongest=0;
  for(const [centerLat,centerLon,latRadius,lonRadius,strength] of hints){
    const dy=(lat-centerLat)/latRadius;
    // Reject distant latitude bands before performing longitude arithmetic.
    if(Math.abs(dy)>=1.35)continue;
    const raw=(lon-centerLon)%360;
    const dx=(raw>=180?raw-360:raw< -180?raw+360:raw)/lonRadius;
    if(Math.abs(dx)>=1.35)continue;
    const radius=Math.hypot(dx,dy);
    strongest=Math.max(strongest,strength*(1-smoothstep(.55,1.35,radius)));
  }
  return strongest;
}

/** Provisional continuous moisture field, shared at every rendering LOD. */
export function sampleProvisionalMoisture(latDeg:number,lonDeg:number,noise:number):number {
  if(!Number.isFinite(latDeg)||Math.abs(latDeg)>90||!Number.isFinite(lonDeg)||!Number.isFinite(noise))
    throw new RangeError('Invalid provisional climate input');
  // Normalize before subtracting regional centres to preserve periodicity.
  const wrapped=lonDeg%360;
  const absLat=Math.abs(latDeg);
  const base=.55+noise*.22-Math.exp(-((absLat-25)**2)/95)*.26+Math.exp(-(latDeg*latDeg)/140)*.32;
  const moisture=base-strongestHint(latDeg,wrapped,DRY)+strongestHint(latDeg,wrapped,WET);
  return Math.max(.02,Math.min(1,moisture));
}
