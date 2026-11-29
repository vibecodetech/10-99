/**
 * File: scripts/narco/roadSemantics.mjs — road width, lanes and sidewalk evidence.
 * L1→L2 pure construction; depends on sourceLength.mjs; consumer belizeOsmExtractor.mjs.
 * Public roadSemantics(tags,fallback); SI metres and raw tag values.
 * Explicit width wins; invalid/ambiguous input uses labelled fallback.
 * Preserve explicit sidewalk sides and direction; no geometry, survey, IO,
 * inferred road markings or existing pack mutation. Deterministic.
 * Tests road-semantics.mjs; knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
export function roadSemantics(tags,fallback){
 const raw=String(tags.width??'').trim(),width=parseSourceLengthMeters(raw);
 const lanesRaw=String(tags.lanes??'').trim();
 const lanes=/^[1-8]$/.test(lanesRaw)?Number(lanesRaw):undefined;
 const known=width!==null;
 // Preserve evidence, never parse width as lanes or infer sidewalk sides.
 return {width:known?width:lanes!==undefined?lanes*3.5:fallback,
  widthEvidence:known?{source:'osm_width',value:raw}:lanes!==undefined?{source:'osm_lanes_estimate',value:lanesRaw}:{source:'type_estimate',value:String(fallback)},
  ...(lanes!==undefined?{lanes}:{}),...(tags.oneway?{oneway:String(tags.oneway)}:{}),...(tags.junction?{junction:String(tags.junction)}:{}),
  ...(tags.sidewalk?{sidewalk:String(tags.sidewalk)}:{}),
  ...(tags['sidewalk:left']?{sidewalkLeft:String(tags['sidewalk:left'])}:{}),
  ...(tags['sidewalk:right']?{sidewalkRight:String(tags['sidewalk:right'])}:{})};
}
