/**
 * 10-99 System B — Procedural PBR World Material & Texture Library
 *
 * Purpose:
 *   Synthesizes physically calibrated, zero-network procedural Canvas PBR
 *   textures (albedo, bump, roughness) for urban infrastructure, buildings,
 *   roads, roundabouts, bridges, and waterways across Planet Earth.
 * Responsibilities:
 *   - Generate tiled sRGB albedo and linear bump/roughness textures with
 *     anisotropic filtering and seamless RepeatWrapping.
 *   - Provide shared GPU materials for Layer 2 chunk meshes to minimize draw
 *     calls and eliminate untextured plastic/white-box primitives.
 * Dependencies:
 *   - `three`.
 * Invariants:
 *   - Zero external image or CDN texture fetches (100% deterministic canvas).
 *   - All created textures and materials are cleanly released in `dispose()`.
 * File src/planet/worldMaterialLibrary.ts; owns shared render materials; consumer narcoChunk3dManager.ts.
 * v0.1.49 concreteRoadMat shares concrete texture ownership, distinct wireframe state.
 * v0.1.84 yellowCurbMat is a shared painted concrete finish, consumer
 * narcoChunk3dManager.ts; approximate color, no geometry or collision ownership.
 * unpavedRoadMaterial.ts supplies a separate shared rough-road finish; owns its disposal.
 * Physical ground glazing separate from opaque facade proxies. Tests building-openings.ts;
 * knowledge world-reconstruction.md, CHANGELOG.md v0.1.17-alpha; visual acceptance pending.
 * Limitations:
 *   - Procedural micro-detail; future phases can swap in baked photogrammetry
 *     atlases without altering chunk geometry builders.
 */

import * as THREE from 'three';
import {createUnpavedRoadMaterial} from './unpavedRoadMaterial.ts';

export interface WorldMaterialSet {
  asphaltMat: THREE.MeshStandardMaterial;
  unpavedMat: THREE.MeshStandardMaterial;
  concreteRoadMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  redCurbMat: THREE.MeshStandardMaterial;
  yellowCurbMat: THREE.MeshStandardMaterial;
  laneWhiteMat: THREE.MeshStandardMaterial;
  laneYellowMat: THREE.MeshStandardMaterial;
  buildingWallMat: THREE.MeshStandardMaterial;
  buildingRoofMat: THREE.MeshStandardMaterial;
  buildingWindowMat: THREE.MeshStandardMaterial;
  interiorGlassMat:THREE.MeshStandardMaterial;
  concreteStructMat: THREE.MeshStandardMaterial;
  steelTrussMat: THREE.MeshStandardMaterial;
  pedestrianRailMat: THREE.MeshStandardMaterial;
  pedestrianFenceMat: THREE.MeshStandardMaterial;
  guardrailYellowMat: THREE.MeshStandardMaterial;
  roundaboutTurfMat: THREE.MeshStandardMaterial;
  canalWaterMat: THREE.MeshStandardMaterial;
  flagClothMat: THREE.MeshStandardMaterial;
  doorTrimMat: THREE.MeshStandardMaterial;
  accentPaintedMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D context for PBR texture');
  return [canvas, ctx];
}

function hashSeed(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildAsphaltTextures(): {map: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const size = 256;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#383d44';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle longitudinal tire-wear bands (u across road width)
  const wear = ctx.createLinearGradient(0, 0, size, 0);
  wear.addColorStop(0.0, 'rgba(92,96,100,0.18)');
  wear.addColorStop(0.18, 'rgba(28,32,38,0.22)');
  wear.addColorStop(0.36, 'rgba(56,61,68,0.05)');
  wear.addColorStop(0.5, 'rgba(72,76,82,0.14)');
  wear.addColorStop(0.64, 'rgba(56,61,68,0.05)');
  wear.addColorStop(0.82, 'rgba(28,32,38,0.22)');
  wear.addColorStop(1.0, 'rgba(92,96,100,0.18)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, size, size);

  // Coarse tropical aggregate speckles
  for (let i = 0; i < 6200; i++) {
    const x = Math.floor(hashSeed(i * 3 + 1) * size);
    const y = Math.floor(hashSeed(i * 3 + 2) * size);
    const r = hashSeed(i * 3 + 3);
    const v = Math.floor(42 + r * 42);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);

    const bv = Math.floor(96 + r * 68);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle hairline thermal tar seams
  ctx.strokeStyle = 'rgba(22,25,29,0.28)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    const sx = hashSeed(k * 19 + 7) * size;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.bezierCurveTo(sx + 10, size * 0.35, sx - 12, size * 0.7, sx + 4, size);
    ctx.stroke();
  }

  return {
    map: configureTexture(cCol, true, 1, 1),
    bump: configureTexture(cBump, false, 1, 1),
  };
}

function buildConcreteTextures(): {map: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const size = 256;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#aba79c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = Math.floor(hashSeed(i * 5 + 11) * size);
    const y = Math.floor(hashSeed(i * 5 + 13) * size);
    const r = hashSeed(i * 5 + 17);
    const v = Math.floor(148 + r * 36);
    ctx.fillStyle = `rgb(${v + 4},${v + 1},${v - 6})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = Math.floor(110 + r * 38);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Sidewalk expansion joints
  ctx.strokeStyle = 'rgba(72,68,62,0.42)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }

  return {
    map: configureTexture(cCol, true, 1, 1),
    bump: configureTexture(cBump, false, 1, 1),
  };
}

function buildStuccoWallTextures(): {map: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const size = 256;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  // Neutral bright base so vertexColors tint cleanly to Belizean stucco/pastel/commercial tones
  ctx.fillStyle = '#e5e2db';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle horizontal clapboard / masonry course banding & tropical weathering
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(40,36,30,0.065)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, size, 2);
    bCtx.fillStyle = '#6c6c6c';
    bCtx.fillRect(0, y, size, 2);
  }

  // Fine plaster / concrete stucco texture
  for (let i = 0; i < 4800; i++) {
    const x = Math.floor(hashSeed(i * 7 + 3) * size);
    const y = Math.floor(hashSeed(i * 7 + 5) * size);
    const r = hashSeed(i * 7 + 9);
    const v = Math.floor(204 + r * 38);
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = Math.floor(108 + r * 44);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle vertical rain streak weathering near top eaves
  for (let s = 0; s < 26; s++) {
    const x = hashSeed(s * 13 + 41) * size;
    const h = 30 + hashSeed(s * 13 + 43) * 90;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(65,62,56,0.14)');
    g.addColorStop(1, 'rgba(65,62,56,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3, h);
  }

  return {
    map: configureTexture(cCol, true, 1, 1),
    bump: configureTexture(cBump, false, 1, 1),
  };
}

function buildCorrugatedRoofTextures(): {map: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const size = 256;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#d4d6d9';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Corrugated galvanized zinc ribs
  for (let x = 0; x < size; x += 8) {
    const g = ctx.createLinearGradient(x, 0, x + 8, 0);
    g.addColorStop(0.0, '#aeb4bc');
    g.addColorStop(0.45, '#eef1f5');
    g.addColorStop(1.0, '#9fa5ae');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 8, size);

    const bg = bCtx.createLinearGradient(x, 0, x + 8, 0);
    bg.addColorStop(0.0, '#4a4a4a');
    bg.addColorStop(0.5, '#d6d6d6');
    bg.addColorStop(1.0, '#4a4a4a');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, 8, size);
  }

  // Horizontal panel lap seams
  ctx.strokeStyle = 'rgba(55,60,68,0.28)';
  ctx.lineWidth = 1.5;
  for (let y = 64; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  return {
    map: configureTexture(cCol, true, 1, 1),
    bump: configureTexture(cBump, false, 1, 1),
  };
}

function buildWindowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#365570');
  grad.addColorStop(0.45, '#1d3347');
  grad.addColorStop(1, '#12202d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle sky reflection slash
  ctx.fillStyle = 'rgba(180,218,245,0.16)';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(54, 0);
  ctx.lineTo(18, size);
  ctx.lineTo(0, size);
  ctx.closePath();
  ctx.fill();

  // Crisp exterior aluminum/wood sash frame & mullions
  ctx.strokeStyle = '#d6d3cb';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 4);
  ctx.lineTo(size * 0.5, size - 4);
  ctx.moveTo(4, size * 0.52);
  ctx.lineTo(size - 4, size * 0.52);
  ctx.stroke();

  return configureTexture(canvas, true, 1, 1);
}

function buildTurfTextures(): {map: THREE.CanvasTexture; bump: THREE.CanvasTexture} {
  const size = 256;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#3f6e33';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 5500; i++) {
    const x = Math.floor(hashSeed(i * 11 + 1) * size);
    const y = Math.floor(hashSeed(i * 11 + 2) * size);
    const r = hashSeed(i * 11 + 3);
    const g = Math.floor(86 + r * 54);
    const red = Math.floor(48 + r * 34);
    const b = Math.floor(34 + r * 24);
    ctx.fillStyle = `rgb(${red},${g},${b})`;
    ctx.fillRect(x, y, 2, 3);
    const bv = Math.floor(90 + r * 72);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureTexture(cCol, true, 3, 3),
    bump: configureTexture(cBump, false, 3, 3),
  };
}

function buildCanalWaterBump(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const wave =
        Math.sin(x * 0.25 + Math.cos(y * 0.18) * 1.4) * 0.5 +
        Math.cos(y * 0.32) * 0.5;
      const v = Math.floor(128 + wave * 42);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  return configureTexture(canvas, false, 2, 6);
}

export function createWorldMaterialSet(): WorldMaterialSet {
  const asphalt = buildAsphaltTextures();
  const unpaved=createUnpavedRoadMaterial();
  const unpavedMat=unpaved.material;
  const concrete = buildConcreteTextures();
  const stucco = buildStuccoWallTextures();
  const roof = buildCorrugatedRoofTextures();
  const winTex = buildWindowTexture();
  const turf = buildTurfTextures();
  const waterBump = buildCanalWaterBump();

  // A repeating cutout mesh, rather than thousands of individual wire meshes.
  const fenceCanvas=document.createElement('canvas');
  fenceCanvas.width=fenceCanvas.height=64;
  const fenceCtx=fenceCanvas.getContext('2d')!;
  fenceCtx.fillStyle='#000'; fenceCtx.fillRect(0,0,64,64);
  fenceCtx.strokeStyle='#fff'; fenceCtx.lineWidth=3;
  for(const d of [-64,0,64]){
    fenceCtx.beginPath(); fenceCtx.moveTo(d,0); fenceCtx.lineTo(d+64,64); fenceCtx.stroke();
    fenceCtx.beginPath(); fenceCtx.moveTo(d+64,0); fenceCtx.lineTo(d,64); fenceCtx.stroke();
  }
  const fenceAlpha=new THREE.CanvasTexture(fenceCanvas);
  fenceAlpha.wrapS=fenceAlpha.wrapT=THREE.RepeatWrapping;
  const textures: THREE.Texture[] = [
    fenceAlpha, unpaved.texture,
    asphalt.map, asphalt.bump, concrete.map, concrete.bump, stucco.map, stucco.bump,
    roof.map, roof.bump, winTex, turf.map, turf.bump, waterBump,
  ];
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphalt.map, bumpMap: asphalt.bump, bumpScale: 0.04, roughness: 0.86, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: concrete.map, bumpMap: concrete.bump, bumpScale: 0.03, roughness: 0.88, metalness: 0.02,
  });
  const redCurbMat = new THREE.MeshStandardMaterial({
    color: 0xa63632, bumpMap: concrete.bump, bumpScale: 0.025, roughness: 0.82, metalness: 0.03,
  });
  // Painted concrete, not reflective road paint or metallic guardrail.
  const yellowCurbMat = new THREE.MeshStandardMaterial({
    color: 0xd5b332, bumpMap: concrete.bump, bumpScale: 0.025, roughness: 0.84, metalness: 0.02,
  });
  const laneWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xeaece9, roughness: 0.65, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const laneYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe6af2e, roughness: 0.62, metalness: 0.03,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const buildingWallMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: stucco.map, bumpMap: stucco.bump, bumpScale: 0.045, roughness: 0.84, metalness: 0.03,
  });
  const buildingRoofMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: roof.map, bumpMap: roof.bump, bumpScale: 0.06, roughness: 0.56, metalness: 0.28,
  });
  const buildingWindowMat = new THREE.MeshStandardMaterial({map: winTex, roughness: 0.16, metalness: 0.42});
  // Actual fixed panes use transparent, double-sided glazing in wall openings;
  // opaque proxy facade texture remains separate for unconstructed storeys.
  const interiorGlassMat=new THREE.MeshStandardMaterial({color:0xb3d9e4,roughness:.14,metalness:0,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide});
  // Road concrete uses the shared concrete textures but independent debug and finish state.
  const concreteRoadMat=new THREE.MeshStandardMaterial({map:concrete.map,bumpMap:concrete.bump,bumpScale:.018,color:0xbcb8aa,roughness:.9,metalness:0});
  const concreteStructMat = new THREE.MeshStandardMaterial({
    map: concrete.map, bumpMap: concrete.bump, bumpScale: 0.035, color: 0xc2beb4, roughness: 0.84, metalness: 0.04,
  });
  const steelTrussMat = new THREE.MeshStandardMaterial({color: 0x6f7b87, roughness: 0.36, metalness: 0.68});
  const pedestrianRailMat=new THREE.MeshStandardMaterial({color:0x42664a,roughness:0.67,metalness:0.22});
  const pedestrianFenceMat=new THREE.MeshStandardMaterial({color:0x42664a,alphaMap:fenceAlpha,alphaTest:0.45,side:THREE.DoubleSide,roughness:0.7});
  const guardrailYellowMat = new THREE.MeshStandardMaterial({color: 0xe5aa1d, roughness: 0.42, metalness: 0.35});
  const roundaboutTurfMat = new THREE.MeshStandardMaterial({
    map: turf.map, bumpMap: turf.bump, bumpScale: 0.06, roughness: 0.92, metalness: 0.0,
  });
  const canalWaterMat = new THREE.MeshStandardMaterial({
    color: 0x164c5c, bumpMap: waterBump, bumpScale: 0.04, roughness: 0.14, metalness: 0.24, transparent: true, opacity: 0.94,
  });
  const flagClothMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide,
  });
  const doorTrimMat = new THREE.MeshStandardMaterial({
    vertexColors: true, bumpMap: stucco.bump, bumpScale: 0.025, roughness: 0.62, metalness: 0.08,
  });
  const accentPaintedMat = new THREE.MeshStandardMaterial({
    vertexColors: true, bumpMap: stucco.bump, bumpScale: 0.02, roughness: 0.54, metalness: 0.06,
  });
  const materials: THREE.Material[] = [
    asphaltMat, unpavedMat, concreteRoadMat, curbMat, redCurbMat, yellowCurbMat, laneWhiteMat, laneYellowMat, buildingWallMat, buildingRoofMat,
    buildingWindowMat, interiorGlassMat, concreteStructMat, steelTrussMat, pedestrianRailMat, pedestrianFenceMat, guardrailYellowMat, roundaboutTurfMat,
    canalWaterMat, flagClothMat, doorTrimMat, accentPaintedMat,
  ];
  return {
    asphaltMat, unpavedMat, concreteRoadMat, curbMat, redCurbMat, yellowCurbMat, laneWhiteMat, laneYellowMat, buildingWallMat, buildingRoofMat,
    buildingWindowMat, interiorGlassMat, concreteStructMat, steelTrussMat, pedestrianRailMat, pedestrianFenceMat, guardrailYellowMat, roundaboutTurfMat,
    canalWaterMat, flagClothMat, doorTrimMat, accentPaintedMat,
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
