/**
 * File: src/geospatial/terrestrialBiomePalette.ts — provisional terrestrial albedo.
 * L3 presentation; owns eight legacy terrestrial palettes and discrete labels,
 * not land/water classification, physical support, surveyed land cover or IO.
 * Depends on ./noise.ts (smoothstep); consumers biomeClassifier.ts and
 * tests/provisional-climate.ts. Temperature Celsius; moisture and noise unitless;
 * RGB perceptual sRGB before the caller's existing linear conversion.
 * Deterministic; finite inputs and bounded moisture; no mutation of world assets.
 * Labels and vegetation density retain legacy priority/thresholds for fixed
 * inputs. Only color blends continuously across transition bands. Synthetic
 * color interpolation is not measured imagery or geographic boundary evidence.
 * KB r182-climate-audit.md; CHANGELOG v0.1.142-alpha baseline. Candidate.
 */
import {smoothstep} from './noise.ts';

type Rgb=readonly [number,number,number];
type Palette=readonly [base:Rgb,detail:Rgb,density:number];
const PALETTES={
  grassland:[[.34,.43,.22],[.05,.05,.04],.34],
  temperate_forest:[[.20,.34,.17],[.05,.05,.04],.76],
  boreal_forest:[[.15,.26,.16],[.04,.04,.04],.72],
  tropical_savanna:[[.39,.44,.21],[.05,.04,.03],.42],
  tropical_rainforest:[[.13,.29,.12],[.05,.05,.025],.92],
  scrubland:[[.47,.43,.27],[.05,.04,.03],.2],
  desert:[[.66,.53,.36],[.07,.056,.042],.03],
  tundra:[[.42,.43,.34],[.05,.05,.04],.14],
} as const satisfies Record<string,Palette>;
export type TerrestrialBiome=keyof typeof PALETTES;
export interface TerrestrialBiomePresentation {biome:TerrestrialBiome;srgb:Rgb;vegetationDensity:number}

/** Preserve legacy label priority for gameplay consumers at the same climate. */
function selectBiome(t:number,m:number):TerrestrialBiome {
  if(t<1.5)return 'tundra';
  if(m<.22)return 'desert';
  if(m<.36)return 'scrubland';
  if(t>21&&m>.62)return 'tropical_rainforest';
  if(t>19)return 'tropical_savanna';
  if(t<8.5)return 'boreal_forest';
  if(m>.52)return 'temperate_forest';
  return 'grassland';
}

/** Evaluate the original palette with its original detail-noise coefficients. */
function colorFor(biome:TerrestrialBiome,detail:number):Rgb {
  const [base,slope]=PALETTES[biome];
  return [base[0]+slope[0]*detail,base[1]+slope[1]*detail,base[2]+slope[2]*detail];
}

/** Blend perceptual color only, in the same reverse priority as label rules. */
export function terrestrialBiomePresentation(temperatureC:number,moisture:number,detailNoise:number):TerrestrialBiomePresentation {
  if(!Number.isFinite(temperatureC)||!Number.isFinite(moisture)||moisture<0||moisture>1||!Number.isFinite(detailNoise))
    throw new RangeError('Invalid terrestrial biome input');
  const t=temperatureC,m=moisture;
  const biome=selectBiome(t,m);
  let color=colorFor('grassland',detailNoise);
  const blend=(target:TerrestrialBiome,weight:number):void=>{
    // Skip zero contributions and keep exact legacy endpoint colors.
    if(weight===0)return;
    const next=colorFor(target,detailNoise);
    if(weight===1){color=next;return;}
    color=[color[0]+(next[0]-color[0])*weight,color[1]+(next[1]-color[1])*weight,color[2]+(next[2]-color[2])*weight];
  };
  // Reverse priority makes high-priority dry/cold biomes dominate as before.
  blend('temperate_forest',smoothstep(.49,.55,m));
  blend('boreal_forest',1-smoothstep(7.5,9.5,t));
  blend('tropical_savanna',smoothstep(18,20,t));
  blend('tropical_rainforest',smoothstep(20,22,t)*smoothstep(.58,.66,m));
  blend('scrubland',1-smoothstep(.30,.42,m));
  blend('desert',1-smoothstep(.18,.26,m));
  blend('tundra',1-smoothstep(.5,2.5,t));
  return {biome,srgb:color,vegetationDensity:PALETTES[biome][2]};
}
