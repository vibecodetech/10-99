/**
 * File: src/pocket/generated/forestLayout.ts — deterministic fictional forest spatial plan.
 * Owns metric terrain, trail, seeded scatter and terrain-triangle support sampling.
 * Depends on recipe.ts; consumers forestTerrain.ts, forestVegetation.ts, forestDetails.ts,
 * registry.ts, tests/pocket-forest.ts. Right-handed Y-up local metres, no WGS84 placement.
 * Pure repeatable construction from a validated recipe; no runtime providers or side effects.
 * Counts are attempt budgets; rejected trail/spacing candidates are not silently relocated.
 * Source: owner submission 20261216-194449, SHA256 14e56af86920ab50281bfefc117153915a88295ec759cbdcafe90e38318ab18f.
 * Knowledge: artifacts/r253-forest.md. Status: R256 implemented, fictional not survey.
 * R256 implemented. Western coastal shelf and upland exclusion replace the old western scatter.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import {validateRecipe,type ForestRecipe} from './recipe.ts';
export const ACRE_SIDE=Math.sqrt(4046.8564224);
export const TERRAIN_SEGMENTS=128;
export interface Site {x:number;y:number;z:number;seed:number;scale:number;angle:number}
export interface TreeSite extends Site {species:'oak'|'birch';height:number;radius:number}
export interface ForestLayout {trees:TreeSite[];bamboo:Site[];stumps:Site[];rocks:Site[];grass:Site[];puddles:Site[]}
export function seeded(seed:number):()=>number{
  // Mulberry32 integer arithmetic; the versioned seed is not cryptographic.
  let state=seed>>>0;return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;
    t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;};
}
export function trailCenter(z:number):number{return Math.sin(z*0.11)*7.5+Math.cos(z*0.05)*3;}
export function trailFactor(x:number,z:number):number{
  const t=Math.max(0,Math.min(1,(Math.abs(x-trailCenter(z))-1.3)/1.5));return t*t*(3-2*t);
}
export function terrainHeight(x:number,z:number):number{
  // A shallow tidal shelf on the western edge grades back into the original terrain.
  if(x<=-19)return Math.max(-.38,(x+28)*.155);
  const mix=Math.min(1,(x+19)/4);
  return (1-mix)*1.395+mix*(Math.sin(x*.07)*Math.cos(z*.07)*1.45+Math.sin(x*.19+z*.13)*.35+
    Math.cos(x*.37-z*.29)*.12-(1-trailFactor(x,z))*.22);
}
export function surfaceHeight(x:number,z:number):number{
  // Match the actual 128x128 rendered terrain triangles, not the continuous formula between vertices.
  const half=ACRE_SIDE/2,step=ACRE_SIDE/TERRAIN_SEGMENTS;
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>half+1e-9||Math.abs(z)>half+1e-9)throw Error('Forest support outside terrain');
  const gx=Math.max(0,Math.min(TERRAIN_SEGMENTS,(x+half)/step)),gz=Math.max(0,Math.min(TERRAIN_SEGMENTS,(z+half)/step));
  const i=Math.min(TERRAIN_SEGMENTS-1,Math.floor(gx)),j=Math.min(TERRAIN_SEGMENTS-1,Math.floor(gz));
  const u=gx-i,v=gz-j,a=terrainHeight(i*step-half,j*step-half),b=terrainHeight(i*step-half,(j+1)*step-half),
    c=terrainHeight((i+1)*step-half,(j+1)*step-half),d=terrainHeight((i+1)*step-half,j*step-half);
  return u+v<=1?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v);
}
export function forestLayout(input:ForestRecipe):ForestLayout{
  const p=validateRecipe(input);
  function scatter(n:number,salt:number,margin:number,minTrail:number,spacing=0,grove=false):Site[]{
    const rand=seeded(p.seed^salt),out:Site[]=[];
    // Independent streams keep one layer's density from perturbing unrelated layers.
    for(let i=0;i<n;i++){
      const x=grove?14+(rand()-.5)*10:(rand()-.5)*(ACRE_SIDE-2*margin);
      const z=grove?-10+(rand()-.5)*10:(rand()-.5)*(ACRE_SIDE-2*margin);
      const s={x,z,y:surfaceHeight(x,z),seed:Math.floor(rand()*4294967296),scale:.7+rand()*.7,angle:rand()*Math.PI*2};
      if(x< -16||trailFactor(x,z)<minTrail||spacing&&out.some(q=>Math.hypot(q.x-x,q.z-z)<spacing))continue;
      out.push(s);
    }return out;
  }
  const trees=scatter(p.trees,11,3,.75,2.5).map((s,i):TreeSite=>{
    const rand=seeded(s.seed),species=i%4===0?'birch':'oak';
    return {...s,species,height:species==='birch'?7.5+rand()*4.5:6.5+rand()*5.5,radius:species==='birch'?.22+rand()*.1:.34+rand()*.22};
  });
  const rand=seeded(p.seed^67),puddles:Site[]=[];
  for(let i=0;i<p.puddles;i++){
    const z=-26+i*3.4+(rand()-.5)*1.2,x=trailCenter(z)+(rand()-.5)*.8;
    puddles.push({x,z,y:surfaceHeight(x,z),seed:Math.floor(rand()*4294967296),scale:.55+rand()*.45,angle:0});
  }
  return {trees,bamboo:scatter(p.bamboo,23,3,.75,.35,true),stumps:scatter(p.stumps,31,3,.75,1),
    rocks:scatter(p.rocks,41,2,.75,.5),grass:scatter(p.grass,53,.5,.35),puddles};
}
