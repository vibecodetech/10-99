import * as xb from 'xrblocks';

import {EarthSceneScript} from './planet/earthSceneScript.ts';
import {narcoWorldRepo} from './world/narcoWorldRepo.ts';
import {runtimeNetworkGuard} from './world/runtimeNetworkGuard.ts';

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) so render
 * cost scales gracefully without altering scene geometry, logic, or UI.
 */
function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr,
    );
  } catch {
    return false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Enforce zero external geographical requests before any scene or UI mounts
  runtimeNetworkGuard.install();
  void narcoWorldRepo.init();

  const isSoftwareGl = detectSoftwareWebGL();
  const options = new xb.Options();
  options.enableVR();
  options.antialias = !isSoftwareGl;
  options.logarithmicDepthBuffer = true;
  options.camera = {near: 0.15, far: 50_000_000};
  options.enableSimulator = false;
  options.xrButton.enabled = false;
  options.setAppTitle('10-99 — Planet Earth');
  options.setAppDescription(
    'Phase 1: Permanent, runtime-independent 1:1 WGS84 Planet Earth with constructed Belize Layer 2 world, playable 1.8m character, and developer geospatial tools.',
  );

  xb.add(new EarthSceneScript(isSoftwareGl));
  void xb.init(options);
});
