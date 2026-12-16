/**
 * File: src/pocket/pocketViewport.ts — Three.js isolated real-time creative renderer.
 * Owns scene, camera, orbit, selection raycast, GPU resources and GLB geometry export.
 * Does not load Earth or implement physics/collision. Depends on three,
 * OrbitControls, GLTFExporter, pocketModel.ts, pocketCameraFit.ts, pocketResourceIndex.ts, pocketPointer.ts; consumer pocketStudio.ts.
 * Public PocketViewport. Metres, right-handed Y-up, XYZ Euler degrees.
 * Render-on-demand; resize observer and DOM listeners disposed on teardown.
 * WebGL failure propagates; exports only authored objects, not grid/light/helpers.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R252 candidate; tests/pocket-editor-policy.ts, pocket-resource-index.ts and pocket-pointer.ts;
 * browser and GPU acceptance pending; r252-pocket-release.md.
 */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import type {PocketObject} from './pocketModel.ts';
import {fitPocketCamera} from './pocketCameraFit.ts';
import {PocketResourceIndex} from './pocketResourceIndex.ts';
import {PocketPointer} from './pocketPointer.ts';

function geometry(shape:PocketObject['shape']):THREE.BufferGeometry{
  // Unit shapes make inspector dimensions correspond to the bounding box.
  switch(shape){
    case 'sphere':return new THREE.SphereGeometry(0.5,32,16);
    case 'cylinder':return new THREE.CylinderGeometry(0.5,0.5,1,32);
    case 'cone':return new THREE.ConeGeometry(0.5,1,32);
    case 'plane': // A thin solid slab has an explicit depth, unlike a zero-thickness face.
    case 'box':return new THREE.BoxGeometry(1,1,1);
  }
}
type PocketMesh=THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
function applyMesh(m:PocketMesh,o:PocketObject,wireframe:boolean):void{
  // Existing primitive geometry stays resident; only actual material/transform values change.
  m.name=o.name;m.userData={pocketId:o.id};
  m.position.set(...o.position);m.scale.set(...o.size);
  m.rotation.set(...o.rotation.map(THREE.MathUtils.degToRad) as [number,number,number],'XYZ');
  m.material.color.set(o.color);m.material.roughness=o.roughness;m.material.metalness=o.metalness;
  if(m.material.wireframe!==wireframe){m.material.wireframe=wireframe;m.material.needsUpdate=true;}
}
function mesh(o:PocketObject,wireframe=false):PocketMesh{
  const m=new THREE.Mesh(geometry(o.shape),new THREE.MeshStandardMaterial());
  applyMesh(m,o,wireframe);return m;
}
function disposeGroup(group:THREE.Group):void{
  for(const item of [...group.children]){
    if(item instanceof THREE.Mesh){item.geometry.dispose();item.material.dispose();}
    group.remove(item);
  }
}
export class PocketViewport{
  private readonly renderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(50,1,0.01,500000);
  private readonly content=new THREE.Group();
  private readonly resources=new PocketResourceIndex<PocketMesh>({
    create:(o,wireframe)=>{const m=mesh(o,wireframe);this.content.add(m);return m;},
    update:applyMesh,
    remove:m=>{this.content.remove(m);m.geometry.dispose();m.material.dispose();},
  });
  private readonly grid=new THREE.GridHelper(100,100,0x667788,0x384653);
  private readonly controls:OrbitControls;
  private readonly outline=new THREE.BoxHelper(new THREE.Object3D(),0xffc45d);
  private readonly observer:ResizeObserver;
  private readonly raycaster=new THREE.Raycaster();
  private readonly pointer=new PocketPointer();
  private disposed=false;
  constructor(private readonly host:HTMLElement,private readonly select:(id:string|null)=>void){
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.scene.background=new THREE.Color(0x172331);
    this.scene.add(this.content,this.grid,new THREE.HemisphereLight(0xffffff,0x53616b,2));
    const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(8,12,6);this.scene.add(sun);
    this.outline.visible=false;this.scene.add(this.outline);
    this.camera.position.set(8,6,10);
    this.host.append(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.target.set(0,0.7,0);this.controls.maxDistance=200000;
    this.controls.addEventListener('change',this.draw);this.controls.update();
    const canvas=this.renderer.domElement;
    // Observe the full gesture before OrbitControls consumes pointer events.
    canvas.addEventListener('pointerdown',this.pointerDown,true);
    canvas.addEventListener('pointermove',this.pointerMove,true);
    canvas.addEventListener('pointerup',this.pointerUp,true);
    canvas.addEventListener('pointercancel',this.cancelPointer,true);
    canvas.addEventListener('lostpointercapture',this.cancelPointer,true);
    canvas.addEventListener('pointerleave',this.pointerLeave,true);
    window.addEventListener('blur',this.resetPointer);
    this.observer=new ResizeObserver(this.resize);this.observer.observe(host);this.resize();
  }
  private draw=():void=>{if(!this.disposed)this.renderer.render(this.scene,this.camera);};
  private resize=():void=>{
    if(this.disposed)return;
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);this.draw();
  };
  private pointerDown=(e:PointerEvent):void=>{this.pointer.down(e);};
  private pointerMove=(e:PointerEvent):void=>{this.pointer.move(e);};
  private cancelPointer=(e:PointerEvent):void=>{this.pointer.cancel(e.pointerId);};
  private pointerLeave=(e:PointerEvent):void=>{
    // Uncaptured pointers may leave without an up event on this canvas.
    if(!this.renderer.domElement.hasPointerCapture(e.pointerId))this.pointer.cancel(e.pointerId);
  };
  private resetPointer=():void=>{this.pointer.reset();};
  // Only a complete single-pointer click inside the visible viewport can select.
  private pointerUp=(e:PointerEvent):void=>{
    if(!this.pointer.up(e))return;
    const b=this.renderer.domElement.getBoundingClientRect();
    if(b.width<=0||b.height<=0||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return;
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),this.camera);
    const hit=this.raycaster.intersectObjects(this.content.children,false)[0];
    this.select(hit?String(hit.object.userData.pocketId):null);
  };
  setObjects(objects:readonly PocketObject[],selected:string|null,wireframe:boolean):void{
    this.resources.sync(objects,wireframe);
    this.content.updateMatrixWorld(true);
    this.setSelection(selected);
  }
  setSelection(id:string|null):void{
    const target=id===null?undefined:this.resources.get(id);
    this.outline.visible=Boolean(target);
    if(target)this.outline.setFromObject(target);
    this.draw();
  }
  frame():void{
    const bounds=new THREE.Box3().setFromObject(this.content);
    const sphere=bounds.isEmpty()?new THREE.Sphere(new THREE.Vector3(),2):bounds.getBoundingSphere(new THREE.Sphere());
    const fit=fitPocketCamera(sphere.radius,this.camera.aspect,this.camera.fov);
    // The camera and orbit distance use the same admitted metric fit and clipping bounds.
    this.camera.near=fit.near;this.camera.far=fit.far;this.camera.updateProjectionMatrix();
    this.controls.minDistance=0.0001;this.controls.maxDistance=fit.maxDistance;
    this.controls.target.copy(sphere.center);
    this.camera.position.copy(sphere.center).add(new THREE.Vector3(1,0.7,1).normalize().multiplyScalar(fit.distance));
    this.controls.update();this.draw();
  }
  // Use fresh meshes so wireframe and viewport helper state cannot leak into output.
  async exportGlb(objects:readonly PocketObject[]):Promise<ArrayBuffer>{
    if(!objects.length)throw Error('No objects to export');
    const group=new THREE.Group();
    try{
      for(const o of objects)group.add(mesh(o));
      group.updateMatrixWorld(true);
      const output=await new GLTFExporter().parseAsync(group,{binary:true});
      if(!(output instanceof ArrayBuffer))throw Error('Expected binary glTF');
      return output;
    }finally{disposeGroup(group);}
  }
  dispose():void{
    if(this.disposed)return;this.disposed=true;
    this.observer.disconnect();this.controls.removeEventListener('change',this.draw);this.controls.dispose();
    const c=this.renderer.domElement;
    c.removeEventListener('pointerdown',this.pointerDown,true);c.removeEventListener('pointermove',this.pointerMove,true);
    c.removeEventListener('pointerup',this.pointerUp,true);c.removeEventListener('pointercancel',this.cancelPointer,true);
    c.removeEventListener('lostpointercapture',this.cancelPointer,true);c.removeEventListener('pointerleave',this.pointerLeave,true);
    window.removeEventListener('blur',this.resetPointer);this.pointer.reset();
    this.resources.clear();this.outline.geometry.dispose();this.outline.material.dispose();
    this.grid.geometry.dispose();const mats=Array.isArray(this.grid.material)?this.grid.material:[this.grid.material];
    mats.forEach(m=>m.dispose());this.renderer.dispose();c.remove();
  }
}
