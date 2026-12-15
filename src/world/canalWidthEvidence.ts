/**
 * src/world/canalWidthEvidence.ts — L2 read-only canal estimates.
 * Index ./canalConstraints.json from scripts/narco/generateCanalConstraints.ts
 * once for ./reconstructionCorrections.ts. Uses ./worldRegistryTypes.ts.
 * Exports applyCanalWidthEvidence. No streaming writes, bank or parcel edits.
 * Exact ordered WGS84 identity, metres. Unknown or superseded rows pass through.
 * Deterministic. Stale bridge sources require offline regeneration and --check.
 * tests/canal-constraints.ts, r232-audit.md, CHANGELOG.md. Implemented, provisional.
 */
import rows from './canalConstraints.json';
import type {NarcoWaterway} from './worldRegistryTypes.ts';

const detail=new Map(rows.map(row=>[row.id,row]));
const overview=new Map(rows.filter(row=>row.overview).map(row=>[JSON.stringify([row.name,row.overview]),row]));

// Restore the complete line at overview resolution too. A simplified chord can
// cut through an adjacent block even when its width matches the detailed way.
export function applyCanalWidthEvidence(w:NarcoWaterway):NarcoWaterway{
 if(w.kind!=='canal'||w.enclosure||(w.widthEvidence&&w.widthEvidence.source!=='type_estimate'))return w;
 const coarse=w.id.startsWith('ov_w_')&&w.width===0;
 const row=coarse?overview.get(JSON.stringify([w.name,w.coords])):detail.get(w.id);
 // A revised name, shape or explicit width invalidates the legacy association.
 if(!row||(!coarse&&(w.width!==14||row.name!==w.name||row.coords.length!==w.coords.length||
  !w.coords.every(([a,b],i)=>a===row.coords[i][0]&&b===row.coords[i][1]))))return w;
 return {...w,width:row.width,coords:coarse?row.coords.map(([a,b])=>[a,b]):w.coords,
  widthEvidence:{source:'local_corridor_estimate',value:'Provisional projected bridge spans '+row.spans.map(s=>s.id).join(',')}};
}
