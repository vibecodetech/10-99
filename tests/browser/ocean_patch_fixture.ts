/**
 * File: tests/browser/ocean_patch_fixture.ts — isolated actual WebGL2 regression.
 * L3 test fixture; owns renderer, synthetic patch, readback and resource disposal;
 * no game simulation, survey, persistence or external IO. Depends on three,
 * src/planet/oceanSystem.ts and src/geodesy/floatingOrigin.ts; consumer
 * tests/browser/ocean_patch_gpu.py. World coordinates are local SI metres.
 * Tests clipping, mask and same footprint above/below in actual pinned shaders.
 * Deterministic orthographic render with constant lights; errors propagate.
 * Software GPU results do not certify real-world imagery or frame performance.
 * Evidence and status: artifacts/r227-release-audit.md; CHANGELOG.md.
 */
import * as THREE from 'three';
import {OceanSystem} from '../../src/planet/oceanSystem.ts';
import {FloatingOrigin} from '../../src/geodesy/floatingOrigin.ts';

function run(){
  // Synthetic patch tangent plane aligned to local X/Z, at stage zero.
  const renderer=new THREE.WebGLRenderer({antialias:false,logarithmicDepthBuffer:true});
  renderer.setSize(256,256); renderer.setClearColor(0x000000); document.body.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.add(new THREE.AmbientLight(0xffffff,2));
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(0,1,0);scene.add(sun);
  const ocean=new OceanSystem(), origin=new FloatingOrigin();scene.add(ocean);
  const target=new THREE.WebGLRenderTarget(256,256);
  const camera=new THREE.OrthographicCamera(-160,160,160,-160,.1,1000);
  const mask=new THREE.DataTexture(new Uint8Array([255,0,0,255,0,0,0,255]),2,1,THREE.RGBAFormat);
  mask.needsUpdate=true;
  const patch={center:new THREE.Vector3(),up:new THREE.Vector3(0,1,0),radius:100,
    channelMask:{texture:mask,east:new THREE.Vector3(1,0,0),south:new THREE.Vector3(0,0,1),spanM:200}};
  const checks:Record<string,number[]>={};
  try{
    // Probe projected positions, not shader source or copied formulas.
    for(const submerged of [false,true]){
      camera.position.set(0,submerged?-200:200,0);camera.up.set(0,0,submerged?1:-1);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      ocean.update(1,{latDeg:17,lonDeg:-88,altMeters:submerged?-2:10},origin,sun.position,submerged?-2:10,submerged,undefined,undefined,0,patch);
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      for(const [name,x,z] of [['wet',50,0],['masked',-50,0],['outside',125,0]] as const){
        const p=new THREE.Vector3(x,0,z).project(camera),rgba=new Uint8Array(4);
        renderer.readRenderTargetPixels(target,Math.floor((p.x+1)*128),Math.floor((p.y+1)*128),1,1,rgba);
        const rgb=Array.from(rgba.slice(0,3));checks[`${submerged?'below':'above'}_${name}`]=rgb;
        if((name==='wet')!==rgb.some(c=>c>0))throw Error(`Unexpected ${name} pixel ${rgb} in ${submerged?'below':'above'} mode`);
      }
      // Display the rendered scene as well for diagnostic screenshots.
      renderer.setRenderTarget(null);renderer.render(scene,camera);
    }
    return {checks,programs:renderer.info.programs?.length??0,renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER)};
  }finally{target.dispose();ocean.dispose();mask.dispose();renderer.dispose();}
}
try{document.body.dataset.result=JSON.stringify({pass:true,...run()});}
catch(error){document.body.dataset.result=JSON.stringify({pass:false,error:String(error)});throw error;}
