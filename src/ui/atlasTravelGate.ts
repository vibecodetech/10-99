/**
 * File: src/ui/atlasTravelGate.ts — single in-world atlas travel request lifecycle.
 * UI coordination only; owns pending state, not spawn loading, actor pose or residency.
 * Depends on injected async boolean travel, busy presentation, close and error callbacks;
 * consumer fullMapView.ts. No coordinates or spatial units owned; exact target via closure.
 * Prevent concurrent dispatch and close only after reported success. False leaves atlas open.
 * Rejected callbacks report failure and release busy state. No network or global listeners.
 * Tests tests/atlas-travel-gate.ts and tests/browser/atlas_destination_ui.py; knowledge gameplay.md.
 * R102: dispose retires UI ownership; late results cannot close/report to a retired view.
 * Status implemented; physical teleport acceptance separate.
 */
export class AtlasTravelGate {
  private pending = false;
  private disposed = false;

  constructor(private readonly setBusy:(busy:boolean)=>void,private readonly close:()=>void,private readonly reportError:(error:unknown)=>void) {}

  isPending():boolean {return this.pending;}

  async run(action:()=>Promise<boolean>):Promise<void> {
    if(this.pending||this.disposed)return;
    this.pending=true;
    let succeeded=false;
    try {
      // Hold the existing map modal open during destination preparation.
      this.setBusy(true);
      succeeded=await action();
    } catch(error) {
      if(!this.disposed)this.reportError(error);
    } finally {
      this.pending=false;
      if(!this.disposed)this.setBusy(false);
    }
    if(succeeded&&!this.disposed)this.close();
  }

  /** Retire this UI owner without pretending to cancel the underlying world task. */
  dispose():void {
    if(this.disposed)return;
    this.disposed=true;
    if(this.pending){this.pending=false;this.setBusy(false);}
  }
}
