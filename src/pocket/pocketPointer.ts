/**
 * File: src/pocket/pocketPointer.ts — single-pointer selection gesture admission.
 * Owns pointer identity, movement threshold and cancellation; not camera or raycast.
 * Layer: creative interaction policy. Consumers pocketViewport.ts, tests/pocket-pointer.ts.
 * Public PocketPointer, PointerSample; coordinates in CSS pixels, no world transforms.
 * Deterministic event state; multi-pointer, nonprimary, canceled or dragged gestures cannot select.
 * No DOM listeners, timers or network. Missing event cleanup is caller-owned.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r252-pocket-release.md.
 * Status: R252 candidate; CHANGELOG.md; native event integration unverified.
 */
export interface PointerSample {pointerId:number;isPrimary:boolean;button:number;clientX:number;clientY:number}
export class PocketPointer{
  private readonly active=new Set<number>();
  private candidate:{id:number;x:number;y:number}|null=null;
  down(e:PointerSample):void{
    // Any second pointer invalidates the whole gesture, even after one finger lifts.
    if(this.active.size||!e.isPrimary||e.button!==0)this.candidate=null;
    else this.candidate={id:e.pointerId,x:e.clientX,y:e.clientY};
    this.active.add(e.pointerId);
  }
  move(e:PointerSample):void{
    // Remember the largest excursion, not merely distance between endpoints.
    const c=this.candidate;
    if(c?.id===e.pointerId&&Math.hypot(e.clientX-c.x,e.clientY-c.y)>4)this.candidate=null;
  }
  up(e:PointerSample):boolean{
    this.move(e);
    const select=this.active.size===1&&this.candidate?.id===e.pointerId&&e.isPrimary&&e.button===0;
    this.cancel(e.pointerId);return select;
  }
  cancel(id:number):void{
    this.active.delete(id);
    if(this.candidate?.id===id)this.candidate=null;
  }
  reset():void{this.active.clear();this.candidate=null;}
}
