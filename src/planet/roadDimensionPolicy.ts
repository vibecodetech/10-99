/**
 * File: src/planet/roadDimensionPolicy.ts — canonical detailed road/deck width.
 * L2-derived engineering policy; owns immutable width result and provenance.
 * Depends on roadProvisionalWidthEvidence.ts, ../world/worldRegistryTypes.ts, ../world/reconstructionCorrections.ts,
 * swingBridgeAssembly.ts. Consumers chunkCorridorTypes.ts (compatibility export),
 * chunkBridgeBuilder.ts, chunkPedestrianBridge.ts, tests/road-dimension-policy.ts.
 * Public resolveRoadDimensions, getEffectiveRoadWidth, isPedestrianOverpass.
 * Units metres; deterministic, no IO, no source mutation. Named bridge sections
 * remain evidence constraints; generic road and vehicle bridge use same rule.
 * Explicit source width/lane estimates are not enlarged by class minima.
 * A reconciled imagery-width observation precedes a lane-count estimate, never an explicit width.
 * v0.1.56 legacy mapped cycleways retain path-scale widths rather than 4m vehicle minimum.
 * v0.1.50 shared Belize/owner provisional defaults apply to missing widths,
 * type estimates and tagged narrow service ways; positive unclassified legacy
 * widths retain earlier behavior pending location evidence.
 * v0.1.75 roundaboutApproachWidthEvidence.ts preserves the exact archived
 * northern PM connectors' 4m legacy estimates; tests roundabout-approach-widths.ts.
 * v0.1.111 explicit one-lane/one-way narrow estimates also bypass two-way
 * class minima, independent of median presence. v0.1.110 accepts global finite opposing-carriageway context from pairedCarriagewayDimensions.ts;
 * avoids unsupported two-way class expansion for corroborated narrow legacy estimates.
 * Milestone 1: separate broad paired legacy context preserves the raw width
 * without claiming a single passage; no explicit/measured width is replaced.
 * v0.1.100 exact archived Central American Boulevard transverse connector
 * retains its 4m estimate; tests civil-finish-paint.ts. Not a surveyed width.
 * Invalid explicit source width fails; missing legacy width uses a provisional
 * fallback. No surveyed road width, grade, lane geometry or L2 persistence claim.
 * Knowledge unified-construction.md; CHANGELOG v0.1.32-alpha. CI pending.
 */
import {broadPairedWidthCandidate,legacyCarriagewayClassMinimumM} from './roadProvisionalWidthEvidence.ts';
import {archivedBoulevardCrossingWidth} from '../world/boulevardCrossingWidthEvidence.ts';
import {measuredSaintJosephConnectorWidth} from '../world/princessMargaretMeasuredEvidence.ts';
import {archivedNorthernApproachWidth} from '../world/roundaboutApproachWidthEvidence.ts';
import {fallbackRoadWidthM} from '../world/roadWidthDefaults.mjs';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {correctedCarriagewayWidth,pedestrianDeckWidth} from '../world/reconstructionCorrections.ts';
import {SWING_BRIDGE_ID,SWING_SECTION} from './swingBridgeAssembly.ts';
export type RoadDimensionResult=Readonly<{widthM:number;basis:'local-reconstruction'|'osm_width'|'osm_lanes_estimate'|'legacy-estimate'|'class-default';pedestrianDeck:boolean}>;
const FOOTWAYS=['footway','pedestrian','steps','cycleway','path'];
const VEHICLE=['motorway','trunk','primary','secondary','tertiary','residential','unclassified','service'];
/** Shared bridge dispatch, never infer a footbridge from the name of a
 * vehicular road. Preserve the existing named pedestrian fallback. */
export function isPedestrianOverpass(road:NarcoRoad):boolean{
 const name=(road.name||'').toLowerCase();
 return FOOTWAYS.includes(road.highway)||(!VEHICLE.includes(road.highway)&&(name.includes('footbridge')||name.includes('pedestrian')));
}
/** Resolve one width for topology, actual surface mesh and collision. Local
 * evidence overlays remain guarded inputs rather than hidden renderer rules. */
export function resolveRoadDimensions(road:NarcoRoad,pairedSinglePassage=false,pairedLegacyWidth=false):RoadDimensionResult{
 const pedestrianDeck=road.bridge&&isPedestrianOverpass(road);
 const result=(widthM:number,basis:RoadDimensionResult['basis']):RoadDimensionResult=>{
  if(!Number.isFinite(widthM)||widthM<=0)throw Error('Invalid resolved road width: '+road.id);
  return {widthM,basis,pedestrianDeck};
 };
 // Existing historic section is specific reviewed reconstruction evidence.
 if(road.bridge&&road.id===SWING_BRIDGE_ID)return result(SWING_SECTION.carriagewayM,'local-reconstruction');
 const source=road.widthEvidence?.source;
 if(source==='osm_width')return result(road.width,source);
 const measured=measuredSaintJosephConnectorWidth(road);
 if(measured!==null)return result(measured,'local-reconstruction');
 if(source==='osm_lanes_estimate')return result(road.width,source);
 // Four separate northern roundabout ribbons must not each inherit the
 // generic two-lane minimum. Preserve their guarded legacy estimate only.
 const approach=archivedNorthernApproachWidth(road);
 if(approach!==null)return result(approach,'legacy-estimate');
 const crossing=archivedBoulevardCrossingWidth(road);
 if(crossing!==null)return result(crossing,'legacy-estimate');
 const reconciled=correctedCarriagewayWidth(road);
 if(reconciled!==null)return result(reconciled,'local-reconstruction');
 const known=Number.isFinite(road.width)&&road.width>0;
 if(pedestrianDeck){
  const width=pedestrianDeckWidth(road);
  return result(width,road.id==='w_295708238'?'local-reconstruction':known?'legacy-estimate':'class-default');
 }
 // Reconstruct only unsourced dimensions using the shared reference policy.
 // Old positive unclassified estimates stay stable until independently reconciled.
 if(!known||source==='type_estimate'||(road.highway==='service'&&['alley','driveway','parking_aisle'].includes(road.service??'')))
  return result(fallbackRoadWidthM(road.highway,road.service,road.lanes===1?'yes':road.oneway),'class-default');
 const base=road.width;
 // Corroborated separate single-passage estimates are not two-way road widths.
 // This context is resolved before road/sidewalk/waterway geometry, never from a desired median size.
 const oneWay=['yes','true','1','-1'].includes((road.oneway??'').trim().toLowerCase());
 const singlePassage=road.lanes===1||oneWay&&road.lanes===undefined||pairedSinglePassage&&!road.bridge&&road.lanes===undefined;
 if(singlePassage&&!FOOTWAYS.includes(road.highway)&&!road.widthEvidence&&base>=3&&base<=4.5)return result(base,'legacy-estimate');
 // A corroborated broad estimate retains its source value, not a guessed
 // narrower target or the single-passage classification used by paint.
 if(pairedLegacyWidth&&broadPairedWidthCandidate(road))return result(base,'legacy-estimate');
 const floor=legacyCarriagewayClassMinimumM(road.highway);
 if(floor!==null)return result(Math.max(floor,base),'legacy-estimate');
 let width:number;
 switch(road.highway){
  case 'footway':case 'path':case 'steps':case 'cycleway':width=Math.min(2.6,Math.max(1.8,base));break;
  default:width=Math.max(4,base);
 }
 return result(width,known?'legacy-estimate':'class-default');
}
export function getEffectiveRoadWidth(road:NarcoRoad):number{return resolveRoadDimensions(road).widthM;}
