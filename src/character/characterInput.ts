/**
 * File: src/character/characterInput.ts — playable input listener ownership.
 * Purpose: convert DOM gestures into held keys and explicit player intents.
 * Responsibilities: keyboard, pointer, drag, blur, wheel and listener cleanup.
 * Non-responsibilities: physics, camera pose, UI mode policy or player mutation.
 * Layer: gameplay input; owns local held-key and drag state. No external IO.
 * Depends on DOM browser event contracts; consumer characterController.ts.
 * Public: CharacterInput, CharacterInputActions, bind, keys, clear.
 * Units: pointer pixels and wheel delta, normalized look deltas in radians.
 * Determinism: fixed event order; callbacks remain owned by the controller.
 * Lifecycle: bind returns exact listener removal; blur and mode-disable clear
 * held input. Browser event dispatch may throw through controller callbacks.
 * Tests: tests/character-view-input.ts; knowledge gameplay.md, quality-register.md,
 * CHANGELOG.md, R90 register. Candidate; actual browser input not accepted.
 */
export interface CharacterInputActions{
  enabled:()=>boolean;canJump:()=>boolean;jump:()=>void;perspective:()=>void;
  look:(yawDelta:number,pitchDelta:number)=>void;zoom:(deltaY:number)=>void;
}
export class CharacterInput{
  private readonly held=new Set<string>();
  private dragging=false;
  private lastX=0;
  private lastY=0;

  /** Expose read-only key state for fixed-step simulation. */
  get keys():ReadonlySet<string>{return this.held;}
  clear():void{this.held.clear();this.dragging=false;}

  /** Install the original input policy without transferring simulation ownership. */
  bind(domElement:HTMLElement,actions:CharacterInputActions):()=>void{
    const isTypingTarget=(target:EventTarget|null):boolean=>{
      if(!(target instanceof HTMLElement))return false;
      return ['INPUT','TEXTAREA','SELECT'].includes(target.tagName);
    };
    const onKeyDown=(e:KeyboardEvent):void=>{
      if(!actions.enabled()||isTypingTarget(e.target))return;
      // Repeat keydowns retain movement intent but never repeat toggles or jumps.
      if(e.code==='Space'&&!e.repeat&&actions.canJump()){actions.jump();e.preventDefault();}
      if(e.code==='KeyV'&&!e.repeat)actions.perspective();
      this.held.add(e.code);
    };
    const onKeyUp=(e:KeyboardEvent):void=>{this.held.delete(e.code);};
    const onMouseDown=(e:MouseEvent):void=>{
      if(!actions.enabled()||e.target!==domElement||e.button!==0)return;
      this.dragging=true;this.lastX=e.clientX;this.lastY=e.clientY;
    };
    const onMouseUp=():void=>{this.dragging=false;};
    const onMouseMove=(e:MouseEvent):void=>{
      if(!actions.enabled())return;
      // Preserve distinct pointer-lock and drag sensitivities from the controller.
      if(document.pointerLockElement===domElement)actions.look(e.movementX*.0024,e.movementY*.0022);
      else if(this.dragging){
        const dx=e.clientX-this.lastX,dy=e.clientY-this.lastY;
        this.lastX=e.clientX;this.lastY=e.clientY;actions.look(dx*.0042,dy*.0038);
      }
    };
    const onWheel=(e:WheelEvent):void=>{if(actions.enabled()&&e.target===domElement)actions.zoom(e.deltaY);};
    const onBlur=():void=>{this.clear();};
    // The same event targets and passive wheel semantics are retained.
    window.addEventListener('keydown',onKeyDown);
    window.addEventListener('keyup',onKeyUp);
    domElement.addEventListener('mousedown',onMouseDown);
    window.addEventListener('mouseup',onMouseUp);
    window.addEventListener('mousemove',onMouseMove);
    domElement.addEventListener('wheel',onWheel,{passive:true});
    window.addEventListener('blur',onBlur);
    return ()=>{
      window.removeEventListener('keydown',onKeyDown);
      window.removeEventListener('keyup',onKeyUp);
      domElement.removeEventListener('mousedown',onMouseDown);
      window.removeEventListener('mouseup',onMouseUp);
      window.removeEventListener('mousemove',onMouseMove);
      domElement.removeEventListener('wheel',onWheel);
      window.removeEventListener('blur',onBlur);
    };
  }
}
