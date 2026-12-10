/**
 * File: src/planet/buildingDoorDefinition.ts — immutable physical entry aperture.
 * L3 pure construction math; no mesh, collision registration, IO or survey.
 * Depends on buildingAperture.ts; consumers buildingDoorGeometry.ts (exports),
 * buildingAlternateEntry.ts; tests/building-compound-grade.ts.
 * Public DoorDefinition and createEntryDoor. Local metres and WGS84 chart.
 * Shared finite interval preserves mapped offset; invalid aperture throws.
 * Deterministic; source identities unchanged. Knowledge world-reconstruction.md;
 * CHANGELOG v0.1.117-alpha. Candidate pending integrated validation.
 */
import {doorInterval,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
export type DoorDefinition={id:string;name:string;hinge:InteriorPoint;ux:number;uz:number;
 width:number;height:number;floorY:number;lat:number;lon:number;my:number;mx:number};
export function createEntryDoor(id:string,ring:readonly InteriorPoint[],shell:InteriorShell):DoorDefinition{
 const a=ring[shell.entryEdge],b=ring[(shell.entryEdge+1)%ring.length];
 const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const interval=doorInterval(len,shell.doorWidth,shell.doorCenterM);
 if(!interval)throw Error('Invalid physical door '+id);
 const {start}=interval;
 return {id:id+':entry:'+shell.entryEdge,name:shell.name,hinge:{e:a.e+ux*start,s:a.s+uz*start},
  ux,uz,width:shell.doorWidth,height:shell.doorHeight,floorY:shell.floorY,
  lat:shell.lat,lon:shell.lon,my:shell.my,mx:shell.mx};
}
