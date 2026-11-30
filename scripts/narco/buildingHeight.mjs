/**
 * File: scripts/narco/buildingHeight.mjs — independent source height and storeys.
 * L1→L2 pure construction; depends on sourceLength.mjs; consumer belizeOsmExtractor.mjs.
 * Public buildingHeight; SI metres, raw height evidence and whole storey count.
 * Explicit height wins; retain both tags independently. Legacy category/levels
 * fallback remains labelled. No survey, geometry, IO, or existing pack mutation.
 * Tests building-height.mjs; knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 * Status: candidate, Cloudflare validation pending.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
export function buildingHeight(tags) {
 const rawHeight=String(tags.height??'').trim(),value=parseSourceLengthMeters(rawHeight);
 const rawLevels=String(tags['building:levels']??'').trim();
 const levels=/^\d+(?:\.\d+)?$/.test(rawLevels)?Number(rawLevels):NaN;
 // Storey evidence must survive an independent height tag.
 const reported=Number.isInteger(levels)&&levels>=1&&levels<=300?{reportedLevels:levels}:{};
 if(value!==null&&value<=2000)return {height:value,heightEvidence:{source:'osm_height',value:rawHeight},...reported};
 if(Number.isFinite(levels)&&levels>=1&&levels<=300)return {height:Number((levels*3.4).toFixed(1)),heightEvidence:{source:'osm_levels_estimate',value:rawLevels},...reported};
 const type=tags.building??'yes';
 let height=5.4;
 if(['cathedral','church','tower'].includes(type))height=14;
 else if(['hotel','hospital','commercial','office'].includes(type))height=11;
 else if(['industrial','warehouse','hangar'].includes(type))height=8.5;
 else if(['apartments','school','university'].includes(type))height=9;
 else if(['hut','shed','garage','kiosk'].includes(type))height=3.4;
 return {height,heightEvidence:{source:'type_estimate',value:type}};
}
