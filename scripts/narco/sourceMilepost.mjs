/**
 * File: scripts/narco/sourceMilepost.mjs — explicit mapped milestone identity.
 * L1→L2 pure extraction; consumer belizeOsmExtractor.mjs; no dependencies or IO.
 * Public sourceMilepost; explicit miles and optional numeric compass facing.
 * Unitless distances not assumed miles, conflicting labels rejected.
 * No surveyed coordinates, orientation inference, geometry or generated signs.
 * Tests road-semantics.mjs; knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 */
export function sourceMilepost(tags){
 if(tags.highway!=='milestone')return null;
 const miles=[tags.distance,tags.name,tags.ref].flatMap(v=>{
  const m=/^(?:mile\s+(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:mi|miles?))$/i.exec(String(v??'').trim());
  return m?[Number(m[1]??m[2])]:[];
 });
 if(!miles.length||miles.some(n=>!Number.isFinite(n)||n<0||n!==miles[0]))return null;
 const direction=String(tags.direction??'').trim(),facing=/^\d+(?:\.\d+)?$/.test(direction)?Number(direction):NaN;
 return {mile:miles[0],source:'OSM highway=milestone; explicit mile label',...(Number.isFinite(facing)&&facing>=0&&facing<=360?{facingDeg:facing%360}:{})};
}
