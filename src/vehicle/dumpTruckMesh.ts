/**
 * File: src/vehicle/dumpTruckMesh.ts
 * Purpose: Build correctly scaled inspectable dump truck.
 * Responsibilities: Cab, chassis, dump body, tires, steering and wheel rotation.
 * Non-responsibilities: Collision and vehicle dynamics.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: three, dumpTruckSpec.ts
 * Depended on by: dumpTruckController.ts
 * Public surface/contracts: DumpTruckMesh, updateWheels, dispose
 * Units: metres, radians; +X right, -Z forward
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Procedural exterior, no licensed cabin or tipping hydraulics.
 * Tests: tests/dump-truck.ts, browser owner smoke
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import * as THREE from 'three';
import {DUMP_TRUCK as S} from './dumpTruckSpec.ts';
export class DumpTruckMesh extends THREE.Group{
 private readonly geometries:THREE.BufferGeometry[]=[];
 private readonly materials:THREE.Material[]=[];
 private readonly wheels:{steer:THREE.Group;spin:THREE.Mesh;front:boolean}[]=[];
 private rotationRad=0;
 private readonly cargo:THREE.Mesh;
 constructor(){
  super();this.name='10-99 6x4 dump truck';
  const mat=(color:number,metalness=.1,roughness=.65)=>{
   const m=new THREE.MeshStandardMaterial({color,metalness,roughness});this.materials.push(m);return m;
  };
  const yellow=mat(0xe1a323),steel=mat(0x44494b,.55),rubber=mat(0x202225),glass=mat(0x243d4b,.3,.22),chrome=mat(0xb8bec2,.7),red=mat(0x9e3024);
  // Build chassis at ground datum y=0; wheel centers match actual axle geometry.
  const box=(w:number,h:number,l:number,x:number,y:number,z:number,m:THREE.Material)=>{
   const g=new THREE.BoxGeometry(w,h,l);this.geometries.push(g);
   const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;this.add(mesh);return mesh;
  };
  box(1.25,.42,8.3,0,.85,0,steel);
  box(2.42,1.75,2.25,0,2.12,-2.36,yellow);
  box(1.9,.9,1.25,0,1.37,-3.7,yellow);
  box(2.42,.18,1.95,0,3.03,-2.38,yellow);
  box(2.0,.8,.06,0,2.65,-3.49,glass);
  for(const x of [-1.218,1.218]){
   box(.05,.8,1.32,x,2.65,-2.42,glass);
   box(.13,.5,.25,x*1.13,2.59,-3.1,chrome);
   box(.38,.18,.75,x*.95,.68,-2.5,steel);
  }
  box(2.5,.38,.18,0,.88,-4.28,chrome);
  box(1.65,.65,.045,0,1.5,-4.335,steel);
  for(const x of [-.95,.95])box(.34,.24,.06,x,1.28,-4.33,chrome);
  // Open steel dump bed with floor, sidewalls, front bulkhead and tailgate.
  box(2.48,.23,5.55,0,1.35,1.58,steel);
  for(const x of [-1.19,1.19]){
   box(.16,1.25,5.55,x,2.06,1.58,yellow);
   for(let z=-.8;z<4.1;z+=.75)box(.10,1.1,.12,x*1.07,2.06,z,steel);
  }
  box(2.48,1.25,.16,0,2.06,4.27,yellow);
  box(2.48,1.55,.16,0,2.21,-1.18,yellow);
  // The load display is only a visual approximation, not individual granular bodies.
  this.cargo=box(2.19,.82,5.18,0,1.89,1.58,mat(0x8e7960));this.cargo.visible=false;
  box(2.44,.28,.15,0,.83,4.29,steel);
  for(const x of [-1.04,1.04])box(.28,.16,.05,x,.95,4.38,red);
  // Six axle-side assemblies, dual rear tires represented by wider tread.
  for(const z of [S.frontAxleZ,S.rearBogieZ-S.tandemSpacingM/2,S.rearBogieZ+S.tandemSpacingM/2]){
   for(const side of [-1,1]){
    const steer=new THREE.Group();steer.position.set(side*S.trackM/2,S.wheelRadiusM,z);this.add(steer);
    const front=z===S.frontAxleZ;
    const g=new THREE.CylinderGeometry(S.wheelRadiusM,S.wheelRadiusM,front?S.wheelWidthM:.48,24);g.rotateZ(Math.PI/2);this.geometries.push(g);
    const spin=new THREE.Mesh(g,rubber);spin.castShadow=true;steer.add(spin);
    const hg=new THREE.CylinderGeometry(.255,.255,.07,16);hg.rotateZ(Math.PI/2);this.geometries.push(hg);
    const hub=new THREE.Mesh(hg,chrome);hub.position.x=side*(front?.18:.25);spin.add(hub);
    this.wheels.push({steer,spin,front});
   }
  }
 }
 setLoaded(loaded:boolean):void{this.cargo.visible=loaded;}
 updateWheels(distance:number,steer:number):void{
  this.rotationRad=(this.rotationRad-distance/S.wheelRadiusM)%(2*Math.PI);
  for(const w of this.wheels){w.steer.rotation.y=w.front?-steer:0;w.spin.rotation.x=this.rotationRad;}
 }
 dispose():void{for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.removeFromParent();}
}
