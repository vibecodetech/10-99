/**
 * File: src/pocket/pocketFlight.ts — focus-scoped metric creative inspection flight.
 * Owns keyboard state and animation scheduling, not physics, selection or Earth.
 * Depends on three, OrbitControls; consumer pocketViewport.ts.
 * Metres/seconds; 18 m/s or 180 m/s boost, normalized diagonal movement, 5-mile radius.
 * Canvas focus required; blur, disable and dispose cancel movement. No perpetual loop when idle.
 * Camera translation is not character collision or gameplay. Knowledge: artifacts/r253-forest.md.
 * Status: R253 candidate; native interaction acceptance pending.
 */
import * as THREE from 'three';
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const keysAllowed=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','Space','ControlLeft','ControlRight','ShiftLeft','ShiftRight']);
export class PocketFlight{
  private enabled=false;private keys=new Set<string>();private raf=0;private last=0;
  private readonly origin=new THREE.Vector3();
  constructor(private readonly canvas:HTMLCanvasElement,private readonly camera:THREE.PerspectiveCamera,private readonly controls:OrbitControls,private readonly draw:()=>void){
    canvas.tabIndex=0;canvas.setAttribute('aria-label','3D workspace viewport');
    canvas.addEventListener('keydown',this.down);canvas.addEventListener('keyup',this.up);
    canvas.addEventListener('blur',this.stop);window.addEventListener('blur',this.stop);
  }
  setEnabled(value:boolean):void{
    this.enabled=value;this.stop();
    if(value){this.origin.copy(this.controls.target);this.canvas.focus({preventScroll:true});}
  }
  setOrigin(origin:THREE.Vector3):void{this.origin.copy(origin);}
  private down=(e:KeyboardEvent):void=>{
    if(!this.enabled||!keysAllowed.has(e.code))return;
    e.preventDefault();e.stopPropagation();this.keys.add(e.code);
    if(!this.raf){this.last=performance.now();this.raf=requestAnimationFrame(this.tick);}
  };
  private up=(e:KeyboardEvent):void=>{
    if(!this.enabled||!keysAllowed.has(e.code))return;e.preventDefault();e.stopPropagation();this.keys.delete(e.code);
    if(!this.keys.size)this.stop();
  };
  private stop=():void=>{this.keys.clear();if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;};
  private tick=(now:number):void=>{
    this.raf=0;if(!this.enabled||!this.keys.size)return;
    const dt=Math.min(.05,Math.max(0,(now-this.last)/1000));this.last=now;
    const forward=this.camera.getWorldDirection(new THREE.Vector3()),right=new THREE.Vector3().crossVectors(forward,this.camera.up).normalize(),move=new THREE.Vector3();
    const has=(k:string)=>this.keys.has(k);
    move.addScaledVector(forward,Number(has('KeyW'))-Number(has('KeyS')));
    move.addScaledVector(right,Number(has('KeyD'))-Number(has('KeyA')));
    move.y+=Number(has('Space')||has('KeyE'))-Number(has('ControlLeft')||has('ControlRight')||has('KeyQ'));
    if(move.lengthSq()>0){
      const speed=has('ShiftLeft')||has('ShiftRight')?180:18;
      const next=this.camera.position.clone().add(move.normalize().multiplyScalar(speed*dt));
      const offset=next.clone().sub(this.origin);if(offset.length()>8046.72)next.copy(this.origin).add(offset.setLength(8046.72));
      this.controls.target.add(next.clone().sub(this.camera.position));this.camera.position.copy(next);this.controls.update();this.draw();
    }
    this.raf=requestAnimationFrame(this.tick);
  };
  dispose():void{
    this.stop();this.canvas.removeEventListener('keydown',this.down);this.canvas.removeEventListener('keyup',this.up);
    this.canvas.removeEventListener('blur',this.stop);window.removeEventListener('blur',this.stop);
  }
}
