/**
 * File: src/botany/habitat.ts — native coastal catalogue and habitat eligibility.
 * Pure WGS84 degrees, SI metres, no runtime providers or persistent state.
 * Exports profiles, coast, coastalSpecies, Species for tree.ts, ../planet/biomeFoliageLayer.ts,
 * ../pocket/assetPanel.ts, ../pocket/generated/registry.ts and earthSites.ts.
 * No dependencies. Unknown or unsuitable terrain yields null. Estimated zonation only.
 * Implemented R256. tests/pocket-botany.ts, artifacts/r256.md and CHANGELOG.md.
 */
export const coast=['red','black','white','buttonwood'] as const;
export type Coastal=typeof coast[number];
export type Species=Coastal|'oak'|'birch';
// Wood, foliage, height and spread are procedural art parameters, not survey data.
export const profiles={
 red:{name:'Red mangrove',latin:'Rhizophora mangle',zone:'Tidal fringe',wood:0x84543c,leaf:0x38632c,h:4.5,w:2.4,length:.123},
 black:{name:'Black mangrove',latin:'Avicennia germinans',zone:'Intertidal basin',wood:0x463a33,leaf:0x657b42,h:5,w:2.1,length:.078},
 white:{name:'White mangrove',latin:'Laguncularia racemosa',zone:'Upper flat',wood:0xa39883,leaf:0x769844,h:4.2,w:1.9,length:.069},
 buttonwood:{name:'Buttonwood',latin:'Conocarpus erectus',zone:'Dry coastal ridge',wood:0x645246,leaf:0x728351,h:3.6,w:2.5,length:.085},
 oak:{name:'Oak',latin:'Quercus sp.',zone:'Temperate woodland',wood:0x695342,leaf:0x557c2b,h:9,w:3.5,length:.18},
 birch:{name:'Birch',latin:'Betula sp.',zone:'Temperate woodland',wood:0xd3cfc0,leaf:0x789536,h:10,w:2.4,length:.095}
} as const;
// The wetland label also occurs on inland channels. Require coastal context for
// real river beds. A positive vegetation field can describe an explicit wetland.
export function coastalSpecies(lat:number,lon:number,biome:string,bed:number,depth:number|null,inland:boolean,density:number):Coastal|null{
 if(![lat,lon,bed,density,depth??0].every(Number.isFinite)||Math.abs(lat)>29||lon< -118||lon> -34)return null;
 if(biome!=='mangrove_wetland'||(inland&&density<=0&&Math.abs(bed)>2.2))return null;
 // The local water stage takes precedence over absolute elevation on wet sites.
 if(depth!==null)return depth>=0&&depth<=.38?'red':null;
 if(bed<-.15||bed>2.2)return null;
 return bed<.12?'red':bed<.52?'black':bed<1.1?'white':'buttonwood';
}
