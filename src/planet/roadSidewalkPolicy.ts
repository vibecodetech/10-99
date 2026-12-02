/**
 * File: src/planet/roadSidewalkPolicy.ts — sidewalk evidence policy.
 * L3 pure source interpretation; depends on worldRegistryTypes.ts and
 * roadSurfaceAppearance.ts. Consumers chunkCorridorTopology.ts and
 * dividerSideOwnership.ts (explicit positive evidence with fallback=false); tests
 * road-surface-appearance.ts. Public roadSidewalkSides, unitless source tags.
 * Explicit side-specific yes/no wins; separate/no suppress synthetic curb.
 * Unpaved ways without evidence get no automatic concrete sidewalk.
 * Existing paved fallback preserved; no survey, geometry, IO or source mutation.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isExplicitUnpavedRoad} from './roadSurfaceAppearance.ts';
export function roadSidewalkSides(road:NarcoRoad,fallback:boolean):{left:boolean;right:boolean}{
 const general=road.sidewalk?.trim().toLowerCase();
 let left=fallback&&!isExplicitUnpavedRoad(road),right=left;
 if(general==='both'||general==='yes')left=right=true;
 else if(general==='left'){left=true;right=false;}
 else if(general==='right'){left=false;right=true;}
 else if(['no','none','separate'].includes(general??''))left=right=false;
 const side=(v:string|undefined,prior:boolean)=>v==='yes'?true:['no','none','separate'].includes(v??'')?false:prior;
 return {left:side(road.sidewalkLeft?.trim().toLowerCase(),left),right:side(road.sidewalkRight?.trim().toLowerCase(),right)};
}
