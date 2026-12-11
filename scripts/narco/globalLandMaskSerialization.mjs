/**
 * File: scripts/narco/globalLandMaskSerialization.mjs — deterministic L2 serialization.
 * Owns generated module text, not files, source acquisition or runtime.
 * Dependencies: Node Buffer; consumer buildGlobalLandMask.mjs. Binary64 degrees,
 * uint32 indices, little-endian. Fixed input yields identical bytes.
 * Tests global-land-mask-source.mjs; KB r178-orbit-audit.md. Implemented.
 */
/** Serialize bounded chunks and a typed manifest; no coordinate rounding. */
export function renderLandMaskModules(index){
  const docs={},imports=[],fields=[];
  for(const [key,values,width] of [['vertices',index.vertices,8],['offsets',index.offsets,4],['edges',index.edges,4]]){
    const names=[],per=540000/width;
    for(let i=0;i<values.length;i+=per){
      const count=Math.min(per,values.length-i),bytes=Buffer.alloc(count*width);
      for(let j=0;j<count;j++){
        if(width===8)bytes.writeDoubleLE(values[i+j],j*width);
        else bytes.writeUInt32LE(values[i+j],j*width);
      }
      const name=key+names.length;
      names.push(name);imports.push("import "+name+" from './"+name+".ts';");
      docs['src/geospatial/generated/'+name+'.ts']='/** Generated L2 data; Natural Earth 5.1.1; do not edit. */\nconst data: string = '+JSON.stringify(bytes.toString('base64'))+';\nexport default data;\n';
    }
    fields.push('  '+key+': ['+names.join(', ')+'],\n  '+key+'Count: '+values.length+',');
  }
  docs['src/geospatial/generated/globalLandMaskManifest.ts']=['/** Generated L2 index manifest; do not edit. Offline constructor: scripts/narco/buildGlobalLandMask.mjs. */',...imports,'export const GLOBAL_LAND_MASK_PAYLOAD = {',...fields,'  inside: '+JSON.stringify(index.inside)+',','} as const;',''].join('\n');
  return docs;
}
