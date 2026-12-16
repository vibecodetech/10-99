/**
 * File: src/index.ts — application startup and exclusive scene admission.
 * Owns mode selection and startup errors, not world or creative data.
 * Depends on xrblocks, planet/earthSceneScript.ts, world/narcoWorldRepo.ts,
 * world/runtimeNetworkGuard.ts, pocket/pocketStudio.ts (lazy); consumer index.html.
 * Public entry via DOMContentLoaded; local authoring branch bypasses Earth init.
 * WGS84 gameplay versus local metric workspace; no simultaneous scene ownership.
 * Failures surface in startup dialog. Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R253 candidate asynchronous creative startup; tests/pocket-build-wiring.mjs, tests/pocket-dimension.ts; CHANGELOG.md.
 */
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
    if (!gl) throw new Error('WebGL 2 is unavailable. Enable graphics acceleration or use a WebGL 2 compatible browser.');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr,
    );
  } catch (error) {
    throw error;
  }
}

async function start(): Promise<void> {
  // Enforce zero external geographical requests before any scene or UI mounts
  runtimeNetworkGuard.install();
  // Pocket Dimension owns an isolated local scene; do not initialize Earth or XR.
  if(new URL(location.href).searchParams.get('mode')==='pocket'){
    const {mountPocketStudio}=await import('./pocket/pocketStudio.ts');
    await mountPocketStudio();return;
  }
  // Fail unsupported renderers before initializing large geographical datasets.
  const isSoftwareGl = detectSoftwareWebGL();
  await narcoWorldRepo.init();
  if (!narcoWorldRepo.getBelizeRegion()) throw new Error('World data could not be loaded. Check your connection and retry.');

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
  await xb.init(options);
}

document.addEventListener('DOMContentLoaded', () => {
  void start().catch((error: unknown) => {
    const dialog = document.createElement('dialog');
    const title = document.createElement('h1');
    title.textContent = '10-99 could not start';
    const detail = document.createElement('p');
    detail.textContent = error instanceof Error ? error.message : 'Renderer initialization failed.';
    const retry = document.createElement('button');
    retry.textContent = 'Retry startup';
    retry.onclick = () => location.reload();
    dialog.append(title, detail, retry);
    // A broken creative save or unsupported viewport must not trap Earth entry.
    if(new URL(location.href).searchParams.get('mode')==='pocket'){
      const exit=document.createElement('button');exit.textContent='Return to Earth title';
      exit.onclick=()=>{const url=new URL(location.href);url.searchParams.delete('mode');url.searchParams.delete('template');location.assign(url.href);};
      dialog.append(exit);
    }
    dialog.addEventListener('cancel', event => event.preventDefault());
    document.body.append(dialog);
    dialog.showModal();
  });
});
