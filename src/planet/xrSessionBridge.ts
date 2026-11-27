import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';

import {GeodeticCoord} from '../types.ts';

export interface XrSpatialCallbacks {
  onBelizeSpawn: () => void;
  onOrbitView: () => void;
  onToast: (message: string) => void;
}

/**
 * Configures physically based Three.js renderer settings (IBL, shadows, tone
 * mapping, WebGL context-loss guards) and manages the optional WebXR session
 * & spatial xb.UICard HUD.
 */
export class XrSessionBridge {
  private xrCard: xb.UICard | null = null;
  private xrStatusText: xb.UIText | null = null;
  private inXrSession = false;

  configureRenderer(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    onToast: (msg: string) => void,
  ): () => void {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(
      isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    if (!isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.42;
      pmrem.dispose();
    }

    camera.fov = 62;
    camera.near = 0.15;
    camera.far = 50_000_000;
    camera.updateProjectionMatrix();

    const canvas = renderer.domElement;
    const onLost = (e: Event): void => {
      e.preventDefault();
      onToast('WebGL context paused — waiting for restore.');
    };
    const onRestored = (): void => {
      onToast('WebGL context restored.');
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }

  buildSpatialCard(
    parent: THREE.Object3D,
    callbacks: XrSpatialCallbacks,
  ): void {
    this.xrStatusText = new xb.UIText({
      text: 'Belize City · 1:1 WGS84 Earth',
      style: {fontSize: 18, textAlign: 'center'},
    });
    this.xrCard = new xb.UICard({
      size: {width: 0.56, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {flexDirection: 'column', gap: 10, padding: 16},
      children: [
        new xb.UIText({
          text: '10-99 — Planet Earth',
          style: {fontSize: 24, fontWeight: 'bold', textAlign: 'center'},
        }),
        this.xrStatusText,
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 10},
          children: [
            new xb.UIButton({
              label: 'Belize Waterfront',
              onClick: () => callbacks.onBelizeSpawn(),
              style: {flexGrow: 1},
            }),
            new xb.UIButton({
              label: 'Orbit View',
              onClick: () => callbacks.onOrbitView(),
              style: {flexGrow: 1},
            }),
          ],
        }),
      ],
    });
    this.xrCard.visible = false;
    parent.add(this.xrCard);
  }

  isSessionActive(): boolean {
    return this.inXrSession;
  }

  onSessionStarted(): void {
    this.inXrSession = true;
    if (this.xrCard) {
      this.xrCard.visible = true;
      this.xrCard.position.set(0, 1.5, -1.2);
    }
  }

  onSessionEnded(): void {
    this.inXrSession = false;
    if (this.xrCard) this.xrCard.visible = false;
  }

  updateSpatialTelemetry(coord: GeodeticCoord): void {
    if (this.xrStatusText && this.inXrSession) {
      this.xrStatusText.text = `${coord.latDeg.toFixed(3)}°, ${coord.lonDeg.toFixed(3)}° · ${Math.round(coord.altMeters)}m ASL`;
    }
  }

  async requestXrSession(onToast: (msg: string) => void): Promise<void> {
    if (!navigator.xr) {
      onToast(
        'WebXR headset not detected — continuing in full 3D desktop mode.',
      );
      return;
    }
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      if (!supported) {
        onToast('Immersive WebXR not supported on this browser.');
        return;
      }
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      await (xb.core.renderer as THREE.WebGLRenderer).xr.setSession(session);
    } catch {
      onToast('Could not start WebXR session on this device.');
    }
  }
}
