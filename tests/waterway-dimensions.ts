/** Source width and shared fallback contract; independent of rendering. */
import assert from 'node:assert/strict';
import {resolveWaterwayDimensions} from '../src/world/waterwayDimensions.ts';
const base = {id:'test',name:'',kind:'canal',width:14,coords:[] as [number,number][]};
assert.equal(resolveWaterwayDimensions(base).halfW,7);
assert.equal(resolveWaterwayDimensions({...base,width:2,widthEvidence:{source:'osm_width',value:'2 m'}}).halfW,1);
assert.equal(resolveWaterwayDimensions({...base,kind:'river',width:200,widthEvidence:{source:'osm_width',value:'200 m'}}).halfW,100);
assert.equal(resolveWaterwayDimensions({...base,kind:'drain',width:6}).halfW,0.45);
assert.equal(resolveWaterwayDimensions({...base,kind:'drain',width:2,widthEvidence:{source:'osm_width',value:'2 m'}}).halfW,1);
console.log('Waterway dimensions verified');
