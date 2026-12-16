/**
 * File: src/pocket/pocketViewport.ts — Three.js isolated real-time creative renderer.
 * Owns scene, camera, orbit, selection raycast, GPU resources and GLB geometry export.
 * Does not load Earth or implement physics/collision. Depends on three,
 * OrbitControls, GLTFExporter, pocketModel.ts, pocketCameraFit.ts, pocketResourceIndex.ts, pocketPointer.ts,
 * pocketObjectScene.ts, pocketSceneResources.ts, pocketFlight.ts, generated/forestLayout.ts; consumer pocketStudio.ts.
 * Public PocketViewport. Metres, right-handed Y-up, XYZ Euler degrees.
 * Render-on-demand; resize observer and DOM listeners disposed on teardown.
 * WebGL failure propagates; exports only authored objects, not grid/light/helpers.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Snapshot dependency: pocketSceneSnapshot.ts; test tests/pocket-scene-snapshot.ts.
 * Status: R256 implemented; tests/pocket-editor-policy.ts, pocket-resource-index.ts, pocket-pointer.ts,
 * pocket-forest-geometry.ts; browser/GPU acceptance pending; r253-forest.md.
 * R256 implemented. generated/recipe.ts Member hit identity and coalesced requestAnimationFrame draws.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import type {PocketObject,PocketWorkspace} from './pocketModel.ts';
import {createSceneSnapshot} from './pocketSceneSnapshot.ts';
import {fitPocketCamera} from './pocketCameraFit.ts';
import {PocketResourceIndex} from './pocketResourceIndex.ts';
import {PocketPointer} from './pocketPointer.ts';
import {createObjectScene,applyObjectScene} from './pocketObjectScene.ts';
import {disposeSceneResources} from './pocketSceneResources.ts';
import {PocketFlight} from './pocketFlight.ts';
import type {Member} from './generated/recipe.ts';
import {trailCenter,surfaceHeight} from './generated/forestLayout.ts';

export class PocketViewport{
  private readonly renderer=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(50,1,0.01,500000);
  private readonly content=new THREE.Group();
  private readonly hemi=new THREE.HemisphereLight(0xffffff,0x53616b,2);
  private readonly sun=new THREE.DirectionalLight(0xffffff,2.2);
  private readonly resources=new PocketResourceIndex<THREE.Group>({
    create:(o,wireframe)=>{const m=createObjectScene(o,wireframe);this.content.add(m);return m;},
    update:applyObjectScene,
    remove:m=>{this.content.remove(m);disposeSceneResources(m);},
  });
  private readonly grid=new THREE.GridHelper(100,100,0x667788,0x384653);
  private readonly controls:OrbitControls;
  private readonly flight:PocketFlight;
  private gridEnabled=true;
  private hadEnvironment=false;
  private readonly outline=new THREE.BoxHelper(new THREE.Object3D(),0xffc45d);
  private readonly observer:ResizeObserver;
  private readonly raycaster=new THREE.Raycaster();
  private readonly pointer=new PocketPointer();
  private disposed=false;
  constructor(private readonly host:HTMLElement,private readonly select:(id:string|null)=>void){
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.scene.background=new THREE.Color(0x172331);
    this.content.name='Authored objects';
    this.scene.add(this.content,this.grid,this.hemi);
    this.sun.position.set(8,12,6);this.scene.add(this.sun);
    this.outline.visible=false;this.scene.add(this.outline);
    this.camera.position.set(8,6,10);
    this.host.append(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.target.set(0,0.7,0);this.controls.maxDistance=200000;
    this.controls.addEventListener('change',this.draw);this.controls.update();
    const canvas=this.renderer.domElement;
    this.flight=new PocketFlight(canvas,this.camera,this.controls,this.draw);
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
  private pendingFrame=0;
  // Several inspector and camera changes can share a single render in the same frame.
  private draw=():void=>{
    if(this.disposed||this.pendingFrame)return;
    this.pendingFrame=requestAnimationFrame(()=>{
      this.pendingFrame=0;if(!this.disposed)this.renderer.render(this.scene,this.camera);
    });
  };
  private resize=():void=>{
    if(this.disposed)return;
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);this.draw();
  };
  private pointerDown=(e:PointerEvent):void=>{this.renderer.domElement.focus({preventScroll:true});this.pointer.down(e);};
  private pointerMove=(e:PointerEvent):void=>{this.pointer.move(e);};
  private cancelPointer=(e:PointerEvent):void=>{this.pointer.cancel(e.pointerId);};
  private pointerLeave=(e:PointerEvent):void=>{
    // Uncaptured pointers may leave without an up event on this canvas.
    if(!this.renderer.domElement.hasPointerCapture(e.pointerId))this.pointer.cancel(e.pointerId);
  };
  private resetPointer=():void=>{this.pointer.reset();};
  // Only a complete single-pointer click inside the visible viewport can select.
  picked?:Member;
  // Aim across the four zones without moving any authored object.
  viewShore(id:string){
    const root=this.resources.get(id);if(!root)throw Error('Missing shore');
    root.updateMatrixWorld(true);
    this.camera.position.copy(root.localToWorld(new THREE.Vector3(-40,5,13)));
    this.controls.target.copy(root.localToWorld(new THREE.Vector3(-24,2,1)));
    this.controls.update();this.draw();
  }
  private pointerUp=(e:PointerEvent):void=>{
    if(!this.pointer.up(e))return;
    const b=this.renderer.domElement.getBoundingClientRect();
    if(b.width<=0||b.height<=0||e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)return;
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),this.camera);
    const hit=this.raycaster.intersectObjects(this.content.children,true)[0];
    let node:THREE.Object3D|null=hit?.object??null;
    // Resolve a generated child surface to its single editable authored root.
    // Preserve a member's identity while walking back to the editable parent.
    this.picked=undefined;
    while(node&&node.parent!==this.content){
      if(node.userData.member)this.picked=node.userData.member;
      if(node.userData.batch&&hit.instanceId!==undefined)this.picked={kind:node.userData.batch,index:hit.instanceId};
      node=node.parent;
    }
    this.select(node?String(node.userData.pocketId):null);
  };
  setObjects(objects:readonly PocketObject[],selected:string|null,wireframe:boolean):void{
    this.resources.sync(objects,wireframe);
    const environment=objects.some(o=>o.shape==='generated');
    if(environment!==this.hadEnvironment){this.gridEnabled=!environment;this.hadEnvironment=environment;}
    this.scene.background=new THREE.Color(environment?0xcce0ff:0x172331);
    this.grid.visible=this.gridEnabled;
    this.content.updateMatrixWorld(true);
    this.setSelection(selected);
  }
  setSelection(id:string|null):void{
    const target=id===null?undefined:this.resources.get(id);
    this.outline.visible=Boolean(target);
    if(target)this.outline.setFromObject(target);
    this.draw();
  }
  setFlight(value:boolean):void{this.flight.setEnabled(value);}
  toggleGrid():boolean{this.gridEnabled=!this.gridEnabled;this.grid.visible=this.gridEnabled;this.draw();return this.gridEnabled;}
  enterForest(id:string):void{
    const root=this.resources.get(id);if(!root)throw Error('Environment is not resident');
    root.updateMatrixWorld(true);
    const start=-27,end=-20;
    const point=(z:number)=>new THREE.Vector3(trailCenter(z),surfaceHeight(trailCenter(z),z)+1.8,z);
    this.camera.position.copy(root.localToWorld(point(start)));this.controls.target.copy(root.localToWorld(point(end)));
    this.camera.near=.05;this.camera.far=14000;this.camera.updateProjectionMatrix();
    this.flight.setOrigin(root.getWorldPosition(new THREE.Vector3()));this.controls.update();this.draw();
  }
  frame():void{
    const bounds=new THREE.Box3().setFromObject(this.content);
    const sphere=bounds.isEmpty()?new THREE.Sphere(new THREE.Vector3(),2):bounds.getBoundingSphere(new THREE.Sphere());
    const fit=fitPocketCamera(sphere.radius,this.camera.aspect,this.camera.fov);
    // The camera and orbit distance use the same admitted metric fit and clipping bounds.
    this.camera.near=fit.near;this.camera.far=fit.far;this.camera.updateProjectionMatrix();
    this.controls.minDistance=0.0001;this.controls.maxDistance=fit.maxDistance;
    this.controls.target.copy(sphere.center);this.flight.setOrigin(sphere.center);
    this.camera.position.copy(sphere.center).add(new THREE.Vector3(1,0.7,1).normalize().multiplyScalar(fit.distance));
    this.controls.update();this.draw();
  }
  // Capture resident geometry, instance colors and actual inspection presentation without regenerating.
  exportSceneJson(workspace:PocketWorkspace):string{
    const background=this.scene.background;if(!(background instanceof THREE.Color))throw Error('Unsupported scene background');
    return createSceneSnapshot(this.content,workspace,{camera:this.camera,background,lights:[this.hemi,this.sun],target:this.controls.target,
      renderer:{toneMapping:this.renderer.toneMapping,toneMappingExposure:this.renderer.toneMappingExposure,outputColorSpace:this.renderer.outputColorSpace,logarithmicDepthBuffer:true}});
  }
  // Use fresh meshes so wireframe and viewport helper state cannot leak into output.
  async exportGlb(objects:readonly PocketObject[]):Promise<ArrayBuffer>{
    if(!objects.length)throw Error('No objects to export');
    const group=new THREE.Group();
    try{
      for(const o of objects)group.add(createObjectScene(o));
      group.updateMatrixWorld(true);
      const output=await new GLTFExporter().parseAsync(group,{binary:true});
      if(!(output instanceof ArrayBuffer))throw Error('Expected binary glTF');
      return output;
    }finally{disposeSceneResources(group);}
  }
  dispose():void{
    if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.pendingFrame);
    this.observer.disconnect();this.flight.dispose();this.controls.removeEventListener('change',this.draw);this.controls.dispose();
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
