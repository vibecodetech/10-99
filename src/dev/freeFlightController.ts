import * as THREE from 'three';

import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  ecefToGeodetic,
  geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {EcefVec3, GeodeticCoord} from '../types.ts';

/**
 * Separate Developer Exploration Free-Flight Controller.
 * Operates completely independently of normal character physics, supporting
 * seamless street-level to outer-space traversal with logarithmic speed scaling
 * (1 m/s up to 2,500 km/s) and exact WGS84 coordinate teleportation.
 */
export class FreeFlightController {
  readonly positionEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  readonly geodetic: GeodeticCoord = {latDeg: 17.4958, lonDeg: -88.1862, altMeters: 240};

  private yawRad = 0;
  private pitchRad = -0.35;
  private baseSpeedMetersPerSec = 120;
  private autoAltitudeSpeed = true;
  private active = false;
  private actualSpeedMetersPerSec=0;
  private travelledMeters=0;

  /** Actual integrated movement, not the configured speed setting. */
  getActualSpeed():number{return this.actualSpeedMetersPerSec;}
  getTravelledMeters():number{return this.travelledMeters;}

  private readonly keys = new Set<string>();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  private readonly enuQuat = new THREE.Quaternion();
  private readonly lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly lookQuat = new THREE.Quaternion();
  private readonly worldQuat = new THREE.Quaternion();
  private readonly moveVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3();

  private onSpeedChange?: (speed: number) => void;

  setOnSpeedChange(cb: (speed: number) => void): void {
    this.onSpeedChange = cb;
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.dragging = false;
      this.actualSpeedMetersPerSec=0;
    }
  }

  isActive(): boolean {
    return this.active;
  }

  setBaseSpeed(metersPerSec: number): void {
    this.baseSpeedMetersPerSec = THREE.MathUtils.clamp(metersPerSec, 1, 2_500_000);
    this.onSpeedChange?.(this.baseSpeedMetersPerSec);
  }

  getBaseSpeed(): number {
    return this.baseSpeedMetersPerSec;
  }

  setAutoAltitudeSpeed(enabled: boolean): void {
    this.autoAltitudeSpeed = enabled;
  }

  isAutoAltitudeSpeed(): boolean {
    return this.autoAltitudeSpeed;
  }

  getEffectiveSpeed(): number {
    if (!this.autoAltitudeSpeed) return this.baseSpeedMetersPerSec;
    const altScale = Math.max(8, Math.abs(this.geodetic.altMeters) * 0.45);
    return THREE.MathUtils.clamp(
      Math.max(this.baseSpeedMetersPerSec, altScale),
      1,
      2_500_000,
    );
  }

  getHeadingDeg(): number {
    return (((-THREE.MathUtils.radToDeg(this.yawRad)) % 360) + 360) % 360;
  }

  /**
   * Teleports the free-flight camera to any exact WGS84 coordinate on Earth or in orbit.
   */
  teleportTo(latDeg: number, lonDeg: number, altMeters: number, pitchDeg = -28): void {
    // Explicit developer teleport is separate from continuous flight distance.
    this.actualSpeedMetersPerSec=0;this.travelledMeters=0;
    this.geodetic.latDeg = THREE.MathUtils.clamp(latDeg, -89.999, 89.999);
    this.geodetic.lonDeg = ((lonDeg + 180) % 360 + 360) % 360 - 180;
    this.geodetic.altMeters = THREE.MathUtils.clamp(altMeters, -12_000, 22_000_000);
    geodeticToEcef(
      this.geodetic.latDeg,
      this.geodetic.lonDeg,
      this.geodetic.altMeters,
      this.positionEcef,
    );
    this.pitchRad = THREE.MathUtils.degToRad(pitchDeg);
    if (altMeters > 500_000) {
      // Look straight down at Earth's curvature when teleporting to orbit
      this.pitchRad = -Math.PI * 0.48;
    }
  }

  bindInputEvents(domElement: HTMLElement): () => void {
    const isTyping = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      );
    };

    const onKeyDown = (e: KeyboardEvent): void => {
      if (!this.active || isTyping(e.target)) return;
      this.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };
    const onMouseDown = (e: MouseEvent): void => {
      if (!this.active || e.target !== domElement) return;
      if (e.button === 0) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    };
    const onMouseUp = (): void => {
      this.dragging = false;
    };
    const onMouseMove = (e: MouseEvent): void => {
      if (!this.active) return;
      if (document.pointerLockElement === domElement) {
        this.yawRad -= e.movementX * 0.0024;
        this.pitchRad = THREE.MathUtils.clamp(
          this.pitchRad - e.movementY * 0.0022,
          -1.54,
          1.54,
        );
      } else if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.yawRad -= dx * 0.004;
        this.pitchRad = THREE.MathUtils.clamp(
          this.pitchRad - dy * 0.0038,
          -1.54,
          1.54,
        );
      }
    };
    const onWheel = (e: WheelEvent): void => {
      if (!this.active || e.target !== domElement) return;
      const factor = e.deltaY < 0 ? 1.25 : 0.8;
      this.setBaseSpeed(this.baseSpeedMetersPerSec * factor);
    };
    const onBlur = (): void => {
      this.keys.clear();
      this.dragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    domElement.addEventListener('wheel', onWheel, {passive: true});
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
    };
  }

  update(
    dt: number,
    origin: FloatingOrigin,
    camera: THREE.PerspectiveCamera,
    sampleGroundElevation?: (latDeg: number, lonDeg: number) => number,
  ): void {
    setEnuQuaternion(this.geodetic.latDeg, this.geodetic.lonDeg, this.enuQuat);
    this.lookEuler.set(this.pitchRad, this.yawRad, 0, 'YXZ');
    this.lookQuat.setFromEuler(this.lookEuler);
    this.worldQuat.copy(this.enuQuat).multiply(this.lookQuat);

    this.actualSpeedMetersPerSec=0;
    if (this.active) {
      let fwd = 0;
      let right = 0;
      let up = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
      if (this.keys.has('KeyE') || this.keys.has('Space')) up += 1;
      if (this.keys.has('KeyQ') || this.keys.has('ControlLeft')) up -= 1;

      if (fwd !== 0 || right !== 0 || up !== 0) {
        const boost =
          this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 5.0 : 1.0;
        const speed = this.getEffectiveSpeed() * boost;

        // Forward/Right in camera view space, Up along local WGS84 normal
        this.moveVec.set(right, 0, -fwd);
        if (this.moveVec.lengthSq() > 0) this.moveVec.normalize();
        this.moveVec.applyQuaternion(this.worldQuat);

        this.upVec.set(0, up, 0).applyQuaternion(this.enuQuat);
        this.moveVec.add(this.upVec);
        // Combined ascent/forward input must not exceed commanded speed.
        if(this.moveVec.lengthSq()>1)this.moveVec.normalize();
        const oldX=this.positionEcef.x,oldY=this.positionEcef.y,oldZ=this.positionEcef.z;

        this.positionEcef.x += this.moveVec.x * speed * dt;
        this.positionEcef.y += this.moveVec.y * speed * dt;
        this.positionEcef.z += this.moveVec.z * speed * dt;

        ecefToGeodetic(
          this.positionEcef.x,
          this.positionEcef.y,
          this.positionEcef.z,
          this.geodetic,
        );

        // Prevent flying underground into subterranean ocean plane while allowing underwater ocean exploration
        if (sampleGroundElevation) {
          const groundElev = sampleGroundElevation(
            this.geodetic.latDeg,
            this.geodetic.lonDeg,
          );
          const minAllowedAlt =
            groundElev >= -0.4 ? Math.max(2.2, groundElev + 2.2) : groundElev + 2.0;
          if (this.geodetic.altMeters < minAllowedAlt) {
            this.geodetic.altMeters = minAllowedAlt;
            geodeticToEcef(
              this.geodetic.latDeg,
              this.geodetic.lonDeg,
              this.geodetic.altMeters,
              this.positionEcef,
            );
          }
        }
        const distance=Math.hypot(this.positionEcef.x-oldX,this.positionEcef.y-oldY,this.positionEcef.z-oldZ);
        this.travelledMeters+=distance;
        this.actualSpeedMetersPerSec=dt>0?distance/dt:0;
        // Orientation follows the new geodetic position in the same frame.
        setEnuQuaternion(this.geodetic.latDeg,this.geodetic.lonDeg,this.enuQuat);
        this.worldQuat.copy(this.enuQuat).multiply(this.lookQuat);
      }

      origin.ecefToLocal(this.positionEcef, camera.position);
      camera.quaternion.copy(this.worldQuat);
    }
  }
}
