/**
 * File: tests/provisional-climate.ts — climate and terrestrial palette regression.
 * Engineering tests; deterministic numerical controls, not measured climate,
 * GPU appearance, physical terrain or full world acceptance. Depends on
 * node:assert/strict, provisionalClimate.ts, terrestrialBiomePalette.ts and
 * biomeClassifier.ts; consumer scripts/validateGeometry.mjs. Degrees, Celsius,
 * normalized moisture and sRGB/linear RGB; assertions fail explicitly, no IO.
 * KB r182-climate-audit.md; status candidate regression.
 */
import assert from 'node:assert/strict';
import {sampleProvisionalMoisture} from '../src/geospatial/provisionalClimate.ts';
import {terrestrialBiomePresentation} from '../src/geospatial/terrestrialBiomePalette.ts';
import {classifyBiome} from '../src/geospatial/biomeClassifier.ts';
let checks=0;
const check=(condition:boolean,label:string)=>{assert.ok(condition,label);checks++;};
const near=(a:number,b:number,tol=1e-12)=>Math.abs(a-b)<=tol;
const maxDiff=(a:readonly number[],b:readonly number[])=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const epsilon=1e-6;
// Independent former regional edges: two sides separated by 0.000002 degrees.
const regions=[
  [13,33,-17,37],[14,33,37,60],[-29,-16,-72,-67],[-31,-18,118,142],
  [23,36,-117,-104],[37,46,80,114],[7,21,-94,-77],[-14,6,-76,-48],[-6,6,12,31],
] as const;
let maxMoistureJump=0;
for(const [south,north,west,east] of regions){
  const lat=(south+north)/2,lon=(west+east)/2;
  for(const [a,b,c,d] of [[south-epsilon,lon,south+epsilon,lon],[north-epsilon,lon,north+epsilon,lon],[lat,west-epsilon,lat,west+epsilon],[lat,east-epsilon,lat,east+epsilon]]){
    const delta=Math.abs(sampleProvisionalMoisture(a,b,0)-sampleProvisionalMoisture(c,d,0));
    maxMoistureJump=Math.max(maxMoistureJump,delta);check(delta<1e-6,'former rectangle edge continuity');
  }
}
// Globe-wide finite/bounded/periodic controls, including poles and dateline.
for(let lat=-90;lat<=90;lat+=5)for(let lon=-180;lon<=180;lon+=5)for(const n of [-1,0,1]){
  const m=sampleProvisionalMoisture(lat,lon,n);
  check(Number.isFinite(m)&&m>=.02&&m<=1,'global moisture range');
  check(near(m,sampleProvisionalMoisture(lat,lon+720,n))&&near(m,sampleProvisionalMoisture(lat,lon-360,n)),'longitude periodicity');
}
// Retain approximate dry/wet centre intent; not survey measurements.
check(sampleProvisionalMoisture(23,10,0)<sampleProvisionalMoisture(23,-140,0),'Sahara drier than neutral');
check(sampleProvisionalMoisture(14,-85.5,0)>sampleProvisionalMoisture(14,170,0),'Central America wetter than neutral');
// Independent discrete classifier oracle copied as a decision table, not shared implementation.
const legacy=(t:number,m:number)=>t<1.5?'tundra':m<.22?'desert':m<.36?'scrubland':t>21&&m>.62?'tropical_rainforest':t>19?'tropical_savanna':t<8.5?'boreal_forest':m>.52?'temperate_forest':'grassland';
const densities={tundra:.14,desert:.03,scrubland:.2,tropical_rainforest:.92,tropical_savanna:.42,boreal_forest:.72,temperate_forest:.76,grassland:.34};
for(let ti=-20;ti<=80;ti++)for(let mi=0;mi<=100;mi++){
  const t=ti/2,m=mi/100,result=terrestrialBiomePresentation(t,m,.2),expected=legacy(t,m);
  check(result.biome===expected&&result.vegetationDensity===densities[expected],'legacy label/density parity at fixed climate');
  check(result.srgb.every(c=>Number.isFinite(c)&&c>=0&&c<=1),'bounded palette on noise fixture');
}
// All old decision boundaries and combinations must now have continuous colors.
let maxColorJump=0;
for(const t of [1.5,8.5,19,21])for(const m of [.1,.22,.3,.36,.52,.62,.8]){
  const delta=maxDiff(terrestrialBiomePresentation(t-epsilon,m,0).srgb,terrestrialBiomePresentation(t+epsilon,m,0).srgb);
  maxColorJump=Math.max(maxColorJump,delta);check(delta<1e-5,'temperature color continuity');
}
for(const m of [.22,.36,.52,.62])for(const t of [0,1.5,5,8.5,15,19,21,25]){
  const delta=maxDiff(terrestrialBiomePresentation(t,m-epsilon,0).srgb,terrestrialBiomePresentation(t,m+epsilon,0).srgb);
  maxColorJump=Math.max(maxColorJump,delta);check(delta<1e-5,'moisture color continuity');
}
// Away from transition bands the eight original base colors are preserved.
for(const [t,m,rgb] of [[-5,.1,[.42,.43,.34]],[25,.1,[.66,.53,.36]],[25,.29,[.47,.43,.27]],[25,.8,[.13,.29,.12]],[25,.45,[.39,.44,.21]],[5,.7,[.15,.26,.16]],[15,.7,[.20,.34,.17]],[15,.45,[.34,.43,.22]]] as const)
  check(maxDiff(terrestrialBiomePresentation(t,m,0).srgb,rgb)<1e-12,'legacy endpoint color');
// Production classifier integration: known former Central America discontinuity.
const a=classifyBiome(14,-94-epsilon,100,1,0,0,false),b=classifyBiome(14,-94+epsilon,100,1,0,0,false);
check(Math.abs(a.moisture-b.moisture)<1e-6,'production humidity continuity');
check(maxDiff([a.colorR,a.colorG,a.colorB],[b.colorR,b.colorG,b.colorB])<1e-5,'production linear albedo continuity');
// Wet and special branches still have precedence over generic terrestrial palette.
for(const [lat,lon,elev,mask,urban,wet,expected] of [[17,-88,120,1,false,true,'mangrove_wetland'],[17,-88,-2,-1,true,true,'urban_coastal'],[0,0,-7000,-1,false,false,'ocean_trench'],[0,0,-2000,-1,false,false,'abyssal_ocean'],[0,0,-10,-1,false,false,'coral_reef'],[45,0,-10,-1,false,false,'continental_shelf'],[17,-88,1,1,true,false,'urban_coastal'],[80,0,10,1,false,false,'glacier_ice'],[0,0,4000,1,false,false,'alpine_rock'],[40,0,2,.01,false,false,'coastal_beach']] as const){
  const result=classifyBiome(lat,lon,elev,mask,0,0,urban,wet);
  check(result.biome===expected,'special classification precedence '+expected);
  check([result.colorR,result.colorG,result.colorB].every(v=>v>=0&&v<=1),'special branch linear color');
}
// Malformed climate/palette inputs fail closed rather than publishing NaN.
for(const [lat,lon,n] of [[91,0,0],[NaN,0,0],[0,Infinity,0],[0,0,NaN]]){assert.throws(()=>sampleProvisionalMoisture(lat,lon,n),RangeError);checks++;}
for(const [t,m,n] of [[NaN,.5,0],[0,-.1,0],[0,1.1,0],[0,.5,Infinity]]){assert.throws(()=>terrestrialBiomePresentation(t,m,n),RangeError);checks++;}
console.log(JSON.stringify({suite:'R182 provisional climate',checks,maxMoistureJump,maxColorJump,status:'PASS'}));
