/**
 * File: src/pocket/pocketViewport.ts — Three.js isolated real-time creative renderer.
 * Owns scene, camera, orbit, selection raycast, GPU resources and GLB geometry export.
 * Does not load Earth or implement physics/collision. Depends on three,
 * OrbitControls, GLTFExporter, pocketModel.ts; consumer pocketStudio.ts.
 * Public PocketViewport. Metres, right-handed Y-up, XYZ Euler degrees.
 * Render-on-demand; resize observer and DOM listeners disposed on teardown.
 * WebGL failure propagates; exports only authored objects, not grid/light/helpers.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R249 candidate; tests/pocket-dimension.ts covers model, browser acceptance pending.
 */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import type {PocketObject} from './pocketModel.ts';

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
function mesh(o:PocketObject):THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>{
  const m=new THREE.Mesh(geometry(o.shape),new THREE.MeshStandardMaterial({
    color:o.color,roughness:o.roughness,metalness:o.metalness}));
  m.name=o.name;m.userData={pocketId:o.id};
  m.position.set(...o.position);m.scale.set(...o.size);
  m.rotation.set(...o.rotation.map(THREE.MathUtils.degToRad) as [number,number,number],'XYZ');
  return m;
}
function disposeGroup(group:THREE.Group):void{
  for(const item of [...group.children]){
    if(item instanceof THREE.Mesh){item.geometry.dispose();item.material.dispose();}
    group.remove(item);
  }
}
export class PocketViewport{
  private readonly renderer=new THREE.WebGLRenderer({antialias:true});
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(50,1,0.01,500000);
  private readonly content=new THREE.Group();
  private readonly grid=new THREE.GridHelper(100,100,0x667788,0x384653);
  private readonly controls:OrbitControls;
  private readonly outline=new THREE.BoxHelper(new THREE.Object3D(),0xffc45d);
  private readonly observer:ResizeObserver;
  private readonly raycaster=new THREE.Raycaster();
  private down:[number,number]|null=null;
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
    canvas.addEventListener('pointerdown',this.pointerDown);
    canvas.addEventListener('pointerup',this.pointerUp);
    canvas.addEventListener('pointercancel',this.cancelPointer);
    this.observer=new ResizeObserver(this.resize);this.observer.observe(host);this.resize();
  }
  private draw=():void=>{if(!this.disposed)this.renderer.render(this.scene,this.camera);};
  private resize=():void=>{
    if(this.disposed)return;
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);this.draw();
  };
  private pointerDown=(e:PointerEvent):void=>{this.down=e.button===0?[e.clientX,e.clientY]:null;};
  private cancelPointer=():void=>{this.down=null;};
  // Only a short click selects; orbit drags never change selection.
  private pointerUp=(e:PointerEvent):void=>{
    const d=this.down;this.down=null;
    if(!d||Math.hypot(e.clientX-d[0],e.clientY-d[1])>4)return;
    const b=this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),this.camera);
    const hit=this.raycaster.intersectObjects(this.content.children,false)[0];
    this.select(hit?String(hit.object.userData.pocketId):null);
  };
  setObjects(objects:readonly PocketObject[],selected:string|null,wireframe:boolean):void{
    disposeGroup(this.content);
    for(const o of objects){const m=mesh(o);m.material.wireframe=wireframe;this.content.add(m);}
    this.content.updateMatrixWorld(true);
    this.setSelection(selected);
  }
  setSelection(id:string|null):void{
    const target=this.content.children.find(o=>o.userData.pocketId===id);
    this.outline.visible=Boolean(target);
    if(target)this.outline.setFromObject(target);
    this.draw();
  }
  frame():void{
    const bounds=new THREE.Box3().setFromObject(this.content);
    const center=bounds.isEmpty()?new THREE.Vector3():bounds.getCenter(new THREE.Vector3());
    const extent=bounds.isEmpty()?4:Math.max(1,bounds.getSize(new THREE.Vector3()).length());
    this.controls.target.copy(center);
    this.camera.position.copy(center).add(new THREE.Vector3(1,0.7,1).normalize().multiplyScalar(extent*1.6));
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
    c.removeEventListener('pointerdown',this.pointerDown);c.removeEventListener('pointerup',this.pointerUp);
    c.removeEventListener('pointercancel',this.cancelPointer);
    disposeGroup(this.content);this.outline.geometry.dispose();this.outline.material.dispose();
    this.grid.geometry.dispose();const mats=Array.isArray(this.grid.material)?this.grid.material:[this.grid.material];
    mats.forEach(m=>m.dispose());this.renderer.dispose();c.remove();
  }
}
