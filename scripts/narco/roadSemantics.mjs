/**
 * File: scripts/narco/roadSemantics.mjs — road width, lanes and sidewalk evidence.
 * L1→L2 pure construction; depends on sourceLength.mjs; consumer roadRecordSemantics.mjs; tests/road-semantics.mjs.
 * Public roadSemantics(tags,fallback); SI metres and raw tag values.
 * Explicit width wins; invalid/ambiguous input uses labelled fallback.
 * v0.1.50 preserves service subtype and uses shared class-aware lane estimates.
 * Preserve explicit sidewalk sides and direction; no geometry, survey, IO,
 * inferred road markings or existing pack mutation. Deterministic.
 * Tests road-semantics.mjs; knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
import {fallbackLaneWidthM} from '../../src/world/roadWidthDefaults.mjs';
export function roadSemantics(tags,fallback){
 const raw=String(tags.width??'').trim(),width=parseSourceLengthMeters(raw);
 const lanesRaw=String(tags.lanes??'').trim();
 const lanes=/^[1-8]$/.test(lanesRaw)?Number(lanesRaw):undefined;
 const known=width!==null;
 // Preserve evidence, never parse width as lanes or infer sidewalk sides.
 return {width:known?width:lanes!==undefined?lanes*(tags.highway?fallbackLaneWidthM(tags.highway):3.5):fallback,
  widthEvidence:known?{source:'osm_width',value:raw}:lanes!==undefined?{source:'osm_lanes_estimate',value:lanesRaw}:{source:'type_estimate',value:String(fallback)},
  ...(lanes!==undefined?{lanes}:{}),...(tags.service?{service:String(tags.service)}:{}),...(tags.oneway?{oneway:String(tags.oneway)}:{}),...(tags.junction?{junction:String(tags.junction)}:{}),
  ...(tags.sidewalk?{sidewalk:String(tags.sidewalk)}:{}),
  ...(tags['sidewalk:left']?{sidewalkLeft:String(tags['sidewalk:left'])}:{}),
  ...(tags['sidewalk:right']?{sidewalkRight:String(tags['sidewalk:right'])}:{})};
}
