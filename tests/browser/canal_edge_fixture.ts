/**
 * tests/browser/canal_edge_fixture.ts — R239 isolated WebGL2 contour test.
 * Browser entry point, bundled with rolldown. Uses Three.js and frozen
 * ./zietown_segments.json from bz_r89_c57 via ../../src/planet/chunkCorridorTopology.ts.
 * Compares R237 raster control with LocalCanalMask using the localEnvironment.ts
 * threshold, no game scene or terrain grades. East/south metres, bottom-up pixels.
 * Owns disposable page and GPU resources. Throws on missing WebGL, edge loss,
 * multiple transitions or excessive deviation. GPU precision varies. Implemented.
 * See artifacts/r239-audit.md and CHANGELOG.md. No runtime dependency.
 */
import * as T from 'three';
import parts from './zietown_segments.json';
import type {ResolvedWaterwaySegment} from '../../src/planet/chunkCorridorTypes.ts';
import {LocalTerrainFrame} from '../../src/planet/localTerrainFrame.ts';
import {LocalCanalMask} from '../../src/planet/localCanalMask.ts';
import {canalGradeSections} from '../../src/planet/canalMaskSections.ts';

const frame=new LocalTerrainFrame(17.4877,-88.1921),segments=parts as unknown as ResolvedWaterwaySegment[];
const sections=[...canalGradeSections(segments,frame)],mask=new LocalCanalMask();
mask.rebuild(segments,frame,310);
// Recover the finite exposed wet edge independently of both rasterizers.
const edge=sections.find(q=>!q.bank&&Math.abs(q.ring[1][0]-.82)<.02);
if(!edge)throw Error('Missing reference edge');
const [a,b]=edge.ring.slice(1,3);
const x0=-6.4,z0=-8.2,width=600,height=550,ppm=100;
const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
renderer.setSize(width,height);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const material=new T.ShaderMaterial({uniforms:{field:{value:mask.texture as T.Texture}},
 vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
 // Use actual fragment centres. A hard threshold makes blurring detectable.
 fragmentShader:`uniform sampler2D field;
 void main(){
  vec2 p=gl_FragCoord.xy/100.+vec2(-6.4,-8.2);
  gl_FragColor=texture2D(field,p/620.+.5).r>0.5?vec4(.06,.32,.49,1.):vec4(.31,.48,.26,1.);
 }`});
const plane=new T.PlaneGeometry(2,2);
scene.add(new T.Mesh(plane,material));
// Reproduce the previous white-on-black canvas fill and nearest filtering.
const canvas=document.createElement('canvas');
canvas.width=canvas.height=2048;
const ctx=canvas.getContext('2d')!;
ctx.fillRect(0,0,2048,2048);ctx.fillStyle='white';
for(const {ring} of sections){
 ctx.beginPath();
 for(const [x,z] of ring)ctx.lineTo((x+310)*2048/620,(z+310)*2048/620);
 ctx.closePath();ctx.fill();
}
const old=new T.CanvasTexture(canvas);
old.flipY=old.generateMipmaps=false;
old.minFilter=old.magFilter=T.NearestFilter;
document.body.style.cssText='display:flex;gap:12px;background:#121c27;color:white;font:18px sans-serif';
// Count threshold crossings and measure the transition halfway between pixels.
function measure(texture:T.Texture,label:string){
 material.uniforms.field.value=texture;
 renderer.render(scene,camera);
 const gl=renderer.getContext(),bytes=new Uint8Array(width*height*4);
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 const panel=document.createElement('div'),img=document.createElement('img');
 panel.textContent=label;img.src=renderer.domElement.toDataURL();img.style.display='block';
 panel.append(img);document.body.append(panel);
 let worst=0,step=0,previous=0;
 for(let i=0;i<width;i++){
  const x=x0+(i+.5)/ppm,target=a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
  let crossing=0;
  // Restrict samples to the inspected side away from the opposite wall.
  for(let j=1;j<height;j++){
   const k=4*(j*width+i);
   if(Math.abs(z0+j/ppm-target)<.45&&bytes[k]!==bytes[k-4*width]){
    if(crossing)throw Error('Multiple edge crossings');
    crossing=j;
   }
  }
  if(!crossing)throw Error('Missing edge at '+i);
  worst=Math.max(worst,Math.abs(z0+crossing/ppm-target));
  if(i)step=Math.max(step,Math.abs(crossing-previous));
  previous=crossing;
 }
 return {maxSouthErrorM:worst,largestStepPixels:step};
}
const before=measure(old,'0.1.163 control   ·   nearest'),after=measure(mask.texture,'0.1.164   ·   continuous distance');
console.log(JSON.stringify({before,after,columns:width,ppm}));
if(before.largestStepPixels<20||after.largestStepPixels>2||after.maxSouthErrorM>.012)
 throw Error('Contour regression');
old.dispose();mask.dispose();material.dispose();plane.dispose();renderer.dispose();
document.title='PASS';
