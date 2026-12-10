/**
 * File: src/planet/sceneInputBindings.ts — global keyboard and pointer-lock routing.
 * L3 input adapter; owns listener registration/cleanup, not physics, HUD state or app modes.
 * Depends on character/characterController.ts, vehicle/dumpTruckController.ts,
 * dev/freeFlightController.ts, ui/hudController.ts, localEnvironment.ts and types.ts (types only).
 * Consumer: earthSceneScript.ts. Exports bindSceneShortcuts; route existing keys only.
 * DOM key codes, geodetic degrees/metres passed through unchanged. Mode sampled on each event.
 * Explicit listener cleanup; interaction errors propagate. No browser acceptance implied.
 * R100/R101: preserve title controls keyboard ownership and pending atlas travel modal.
 * Tests: tests/scene-input-routing.ts; gameplay.md, quality-register.md, CHANGELOG R93.
 * R102: discrete global shortcuts ignore repeats, composed input and consumed events.
 * Status: implemented; actual player/browser acceptance separate.
 */
import type {CharacterController} from '../character/characterController.ts';
import type {DumpTruckController} from '../vehicle/dumpTruckController.ts';
import type {FreeFlightController} from '../dev/freeFlightController.ts';
import type {HudController} from '../ui/hudController.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {AppMode} from '../types.ts';
interface SceneShortcutContext {
  getAppMode():AppMode;
  getHud():HudController|null;
  readonly freeFlight:Pick<FreeFlightController,'isActive'>;
  readonly character:Pick<CharacterController,'togglePlayerFlight'|'spawnAt'|'setEnabled'|'getPerspective'|'isPlayerFlying'|'geodetic'>&{readonly rig:Pick<CharacterController['rig'],'visible'>};
  readonly truck:Pick<DumpTruckController,'isDriving'|'exit'|'spawn'|'enter'|'toggleLoad'|'toggleCamera'>;
  readonly localEnv:Pick<LocalEnvironment,'interactDoor'>;
  closeFullMap():void;
  toggleFullMap():void;
  closeDevDrawer():void;
  toggleDevDrawer():void;
  setAppMode(mode:AppMode):void;
}
/** Route exclusive gameplay modes without owning their mutable state. */
export function bindSceneShortcuts(canvas:HTMLCanvasElement,ctx:SceneShortcutContext):()=>void {
    const isTyping = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT');

    const onKeyDown = (e: KeyboardEvent): void => {
      // Every command in this router is discrete. Movement held-key state belongs
      // to the character, vehicle and flight controllers, not this modal router.
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      if (ctx.getAppMode() === 'title') {
        // Focused native buttons and dropdowns must retain their own keyboard actions.
        const button = e.target instanceof HTMLElement && e.target.tagName === 'BUTTON';
        if ((e.code === 'Enter' || e.code === 'Space') && !isTyping(e.target) && !button) {
          e.preventDefault();
          ctx.getHud()?.triggerStartFromInputs();
        }
        return;
      }
      // Pending atlas travel owns the modal until preparation settles, including Escape/F2.
      if(ctx.getHud()?.fullMap.isTravelPending())return;
      // Vehicle ownership and interaction are exclusive with player/free-flight input.
      if(!isTyping(e.target)&&ctx.getAppMode()==='playing'&&!ctx.freeFlight.isActive()&&!ctx.getHud()?.fullMap.isOpen()&&!ctx.getHud()?.devDrawer.isOpen()){
        // Physical door input is ordinary player-only, never vehicle or developer flight.
        // Q belongs to the playable character, never the F2 camera or truck.
        if(e.code==='KeyQ'&&!ctx.truck.isDriving()){
          e.preventDefault();const flying=ctx.character.togglePlayerFlight();
          ctx.getHud()?.showToast(flying?'Character flight ON — Space up, Ctrl/C down, Shift boost. Q to land.':'Character flight OFF — gravity restored.');return;
        }
        if(e.code==='KeyE'&&!ctx.truck.isDriving()){
          e.preventDefault();ctx.getHud()?.showToast(ctx.localEnv.interactDoor(ctx.character.geodetic));return;
        }
        if(e.code==='KeyT'){
          e.preventDefault();
          // While occupied, require a stationary safe exit before replacing.
          // Respawn is an explicit developer action, not a physics teleport.
          if(ctx.truck.isDriving()){
            const exit=ctx.truck.exit();if(!exit){ctx.getHud()?.showToast('Stop the truck and find a safe exit before respawning.');return;}
            ctx.character.spawnAt(exit.latDeg,exit.lonDeg,exit.altMeters);ctx.character.setEnabled(true);ctx.character.rig.visible=ctx.character.getPerspective()==='third-person';
          }
          ctx.getHud()?.showToast(ctx.truck.spawn(ctx.character.geodetic));return;
        }
        if(e.code==='KeyG'){
          e.preventDefault();
          if(ctx.character.isPlayerFlying()&&!ctx.truck.isDriving()){ctx.getHud()?.showToast('Switch off character flight and land before entering a truck.');return;}
          if(ctx.truck.isDriving()){
            const exit=ctx.truck.exit();
            if(!exit){ctx.getHud()?.showToast('Stop the truck and find a clear exit beside the cab.');return;}
            ctx.character.spawnAt(exit.latDeg,exit.lonDeg,exit.altMeters);ctx.character.setEnabled(true);ctx.character.rig.visible=ctx.character.getPerspective()==='third-person';
            ctx.getHud()?.showToast('Exited dump truck.');
          }else if(ctx.truck.enter(ctx.character.geodetic)){
            ctx.character.setEnabled(false);ctx.character.rig.visible=false;ctx.getHud()?.showToast('Driving dump truck. Space brake; G exit when stopped.');
          }else ctx.getHud()?.showToast('Approach the spawned truck cab to enter.');
          return;
        }
        if(ctx.truck.isDriving()&&e.code==='KeyL'){e.preventDefault();ctx.getHud()?.showToast(ctx.truck.toggleLoad());return;}
        if(ctx.truck.isDriving()&&e.code==='KeyV'){e.preventDefault();ctx.truck.toggleCamera();return;}
      }
      if (e.code === 'KeyM' && !isTyping(e.target) && ctx.getAppMode() === 'playing') {
        e.preventDefault();
        ctx.toggleFullMap();
        return;
      }
      if (e.code === 'F2') {
        e.preventDefault();
        if (ctx.getHud()?.fullMap.isOpen()) ctx.closeFullMap();
        ctx.toggleDevDrawer();
        return;
      }
      if (e.code === 'KeyH' && !isTyping(e.target) && ctx.getAppMode() === 'playing' && !ctx.getHud()?.fullMap.isOpen()) {
        ctx.getHud()?.toggleDockCollapse();
        return;
      }
      if (e.code === 'KeyI' && !isTyping(e.target) && ctx.getAppMode() === 'playing' && !ctx.getHud()?.fullMap.isOpen()) {
        ctx.getHud()?.toggleLocationInfo();
        return;
      }
      if (e.code === 'Escape') {
        if (ctx.getHud()?.fullMap.isOpen()) {
          ctx.closeFullMap();
        } else if (ctx.getHud()?.devDrawer.isOpen()) {
          ctx.closeDevDrawer();
        } else if (ctx.getAppMode() === 'playing') {
          ctx.setAppMode('paused');
        } else if (ctx.getAppMode() === 'paused') {
          ctx.setAppMode('playing');
        }
      }
    };

    const onDoubleClick = (): void => {
      if (
        ctx.getAppMode() === 'playing' &&
        !ctx.getHud()?.devDrawer.isOpen() &&
        !ctx.getHud()?.fullMap.isOpen() &&
        document.pointerLockElement !== canvas
      ) {
        void canvas.requestPointerLock?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('dblclick', onDoubleClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('dblclick', onDoubleClick);
    };
  }
