/**
 * File: scripts/narco/surfaceWaterwayOverview.mjs — exposed overview membership.
 * Offline L1→L2 policy; consumers belizeOsmExtractor.mjs, readNativeConstructionSource.mjs.
 * WGS84 degrees; deterministic, no writes. Keep underground source records intact.
 * Exact legacy overview signatures; preserve ambiguous signatures with exposed owners.
 * Does not infer missing enclosure or hydraulic stage. Tests covered-waterway-overview.mjs.
 * Knowledge consolidated-repair-working.md; uncommitted.
 */
export function isBuriedSourceWaterway(w){
 return w.kind!=='coastline'&&w.enclosure?.kind==='covered'&&w.enclosure.source==='osm_tunnel'&&w.enclosure.value==='culvert';
}
/** Match the historical overview simplification exactly. */
export function waterwayOverviewRecord(w){
 const pts=w.coords,out=[pts[0]];
 for(let i=1;i<pts.length-1;i++){
  const last=out.at(-1),p=pts[i];
  if(Math.hypot(p[0]-last[0],p[1]-last[1])>=.0022)out.push(p);
 }
 out.push(pts.at(-1));
 return {name:w.name,kind:w.kind,coords:out};
}
/** Full-catalogue migration only: drop an exact buried-only overview signature. */
export function surfaceWaterwayOverview(overview,chunkMap){
 const buried=new Set(),exposed=new Set(),seen=new Set();
 for(const c of chunkMap.values())for(const w of c.waterways){
  if(seen.has(w.id))continue;seen.add(w.id);
  if(!['river','canal'].includes(w.kind)||w.coords.length<2)continue;
  const signature=JSON.stringify(waterwayOverviewRecord(w));
  (isBuriedSourceWaterway(w)?buried:exposed).add(signature);
 }
 return {...overview,waterways:overview.waterways.filter(w=>{
  const signature=JSON.stringify({name:w.name,kind:w.kind,coords:w.coords});
  return !buried.has(signature)||exposed.has(signature);
 })};
}
