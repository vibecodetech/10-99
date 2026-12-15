/**
 * File: src/world/channelTerrainProfile.ts — shared waterway bed and terrain profile.
 * Purpose: reconcile terrain carving with constructed retaining-wall footprints.
 * Responsibilities: deterministic bed datum and bank interpolation; no mesh, IO or state.
 * Non-responsibilities: measured bank discovery, source width adjustment, coastlines.
 * Depends on: none. Consumers: narcoHydrology.ts, ../geospatial/terrainSampleCore.ts,
 * ../planet/chunkChannelGeometry.ts and tests/channel-road-continuity.ts.
 * Units: metres ASL and horizontal metres; all source widths/positions unchanged.
 * R88: shared mapped envelope and retained-bank helpers consumed by legacyTerrainSupport.ts.
 * R31: channelWaterAsl is the common legacy datum for all channel types.
 * Inland construction adds the same source-derived offset to bed and stage.
 * Contract: retained banks reach original terrain elevation at mapped channel edge;
 * natural rivers retain their wider transition; never artificially raise raw land.
 * Failure/limits: provisional depth; cannot fix erroneous source DEM or surveyed banks.
 * R234: channelForTerrainPatch admits already-masked canal vertices only.
 * Consumer terrainSampleCore.ts; tests/canal-terrain-cutout.ts. Physical queries unchanged.
 * Knowledge: r234-audit.md, recording-audit-register.md, CHANGELOG.md. Scoped CPU pass; hosted pending.
 */
export type ChannelKind='river'|'canal'|'drain';
/** Only the local mesh's already-discarded canal samples may bypass the raw
 * excavation. This does not change physical hydrology or unmasked ground. */
export function channelForTerrainPatch<T extends {kind:ChannelKind}>(channel:T|null,maskedConstructedCanal:boolean):T|null{
  return maskedConstructedCanal&&channel?.kind==='canal'?null:channel;
}
export function channelBedAsl(kind:ChannelKind):number{
  return kind==='river'?-3.4:kind==='canal'?-2:-.75;
}
/** Legacy coastal water stage in metres; a local inland offset is additive. */
export function channelWaterAsl(kind:ChannelKind):number{
  return kind==='drain'?-.18:.04;
}
/** Same mapped bank envelope for bed carving and physical water classification. */
export function channelContainsTerrain(distance:number,halfWidth:number,elevation:number,retained:boolean):boolean{
  return distance<halfWidth+(retained?0:5.5)&&(distance<halfWidth||elevation<.05);
}
/** Keep existing urban retained-bank versus natural river policy. */
export function usesRetainedChannelBanks(kind:ChannelKind,urban:boolean):boolean{
  return kind!=='river'||urban;
}
export function carveChannelTerrain(raw:number,distance:number,halfWidth:number,bed:number,retained:boolean):{elev:number;inside:boolean}{
  // A retained vertical bank must not carve a second trough outside its visible wall.
  const outer=halfWidth+(retained?0:5.5);
  if(distance>=outer)return {elev:raw,inside:false};
  const inner=Math.max(.01,halfWidth-Math.min(1.4,halfWidth*.25));
  const t=Math.max(0,Math.min(1,(distance-inner)/Math.max(.001,outer-inner)));
  const smooth=t*t*(3-2*t);
  const carved=bed+smooth*(Math.max(1.25,raw)-bed);
  const elev=Math.min(raw,carved);
  return {elev,inside:channelContainsTerrain(distance,halfWidth,elev,retained)};
}
