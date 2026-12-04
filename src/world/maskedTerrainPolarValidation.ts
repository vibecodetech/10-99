/**
 * File: src/world/maskedTerrainPolarValidation.ts — contiguous stored pole-row validation.
 * L2 research; owns bounded native row-span enumeration and value comparison.
 * Depends on maskedTerrainLayout.ts (layout and canonical decoder).
 * Consumers maskedRegionalHeightfield.ts, asyncMaskedRegionalHeightfield.ts;
 * tests/terrain-polar-bulk.ts. Public maskedPoleSpans, validateMaskedPoleSpan.
 * Units bytes and native row/column; no geographic resampling, transport,
 * cache ownership, source mutation or physical world authority. Deterministic.
 * Each span is one contiguous tile row, <=4096 bytes; generator uses constant
 * space, no materialized plan. All native representations including canonical
 * missing masks must agree. Malformed values and disagreements fail closed.
 * R78 register and world-reconstruction.md. Experimental construction only.
 */
import {decodeMaskedTerrainNode,invalidMaskedTerrain,type parseMaskedTerrainLayout} from './maskedTerrainLayout.ts';
type Layout=ReturnType<typeof parseMaskedTerrainLayout>;
/** The reader's original storage contract is the only source of byte addresses. */
export function* maskedPoleSpans(layout:Layout,row:number){
 const {width,tileCells}=layout.meta;
 for(let col=0;col<width;col+=tileCells){
  const address=layout.address(row,col);
  yield {...address,length:4*Math.min(tileCells,width-col)};
 }
}
/** Decode each stored value exactly once; undefined denotes no reference yet. */
export function validateMaskedPoleSpan(bytes:DataView,offset:number,length:number,reference:number|null|undefined):number|null{
 if(!Number.isInteger(offset)||!Number.isInteger(length)||offset<0||length<4||length>4096||length%4||offset+length>bytes.byteLength)return invalidMaskedTerrain('invalid polar row span');
 let first=reference;
 for(let i=offset;i<offset+length;i+=4){
  const value=decodeMaskedTerrainNode(bytes,i);
  if(first===undefined)first=value;
  else if(value!==first)return invalidMaskedTerrain('conflicting polar source node or validity mask');
 }
 // The nonempty extent guarantees that a value, possibly null, was decoded.
 if(first===undefined)return invalidMaskedTerrain('empty polar row span');
 return first;
}
