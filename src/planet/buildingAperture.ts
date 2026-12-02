/**
 * File: src/planet/buildingAperture.ts — shared finite building opening contract.
 * L3 pure geometry; owns immutable local-metre opening/shell records, not
 * meshes, collision registration, survey, access permissions or source data.
 * Depends on no modules. Consumers buildingInteriorShell.ts (compatibility
 * exports), buildingEntryPolicy.ts, buildingDoorDefinition.ts, buildingGradeSampling.ts,
 * buildingGroundWindows.ts,
 * buildingFoundationSkirt.ts, buildingInteriorGrade.ts, buildingRoomPartitions.ts.
 * Public InteriorPoint, InteriorShell, createInteriorShell, doorInterval.
 * Local east/up/south metres, WGS84 degrees and ASL chart. Deterministic; no IO.
 * Optional center is distance along oriented wall, never an edge midpoint override
 * in individual consumers. Preserve 0.6m jamb margin and existing headroom gates.
 * Invalid opening yields null at shell admission or throws at emission.
 * Tests building-native-entry.ts, building-openings.ts; knowledge consolidated-repair-working.md.
 * Status: uncommitted, integration validation pending.
 */
export type InteriorPoint={e:number;s:number};
export type InteriorShell={entryEdge:number;doorWidth:number;doorHeight:number;doorCenterM?:number;floorY:number;ceilingY:number;lat:number;lon:number;my:number;mx:number;name:string};

/** Single aperture interval used by wall, door, glazing and foundation. */
export function doorInterval(len:number,width:number,centerM?:number):{start:number;end:number;center:number}|null{
 const center=centerM??len/2,start=center-width/2,end=center+width/2;
 if(![len,width,center].every(Number.isFinite)||width<.95||start<.6-1e-8||end>len-.6+1e-8)return null;
 return {start,end,center};
}
/** Retain an explicitly positioned opening through all later floor adjustments. */
export function createInteriorShell(ring:readonly InteriorPoint[],entryEdge:number,floorY:number,ceilingY:number,lat:number,lon:number,my:number,mx:number,name:string,doorWidth=2,doorHeight=2.35,doorCenterM?:number):InteriorShell|null{
 const a=ring[entryEdge],b=ring[(entryEdge+1)%ring.length];
 if(!a||!b||![floorY,ceilingY,lat,lon,my,mx,doorHeight].every(Number.isFinite)||my<=0||mx<=0||doorHeight<2.05||ceilingY-floorY<Math.max(2.65,doorHeight+.25)-1e-8)return null;
 if(!doorInterval(Math.hypot(b.e-a.e,b.s-a.s),doorWidth,doorCenterM))return null;
 return {entryEdge,doorWidth,doorHeight,...(doorCenterM===undefined?{}:{doorCenterM}),floorY,ceilingY,lat,lon,my,mx,name};
}
