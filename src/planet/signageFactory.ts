import * as THREE from 'three';

import {ArchitecturalStyle, LandmarkSpec} from '../types.ts';

export interface SignageResourceBag {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

interface SignPalette {
  bg: string;
  border: string;
  text: string;
  accent: string;
}

const STYLE_SIGN_PALETTES: Record<ArchitecturalStyle, SignPalette> = {
  caribbean_colonial: {
    bg: '#0c4d35',
    border: '#eef2f5',
    text: '#f8fafc',
    accent: '#e5a93c',
  },
  latin_colonial: {
    bg: '#163156',
    border: '#e5c687',
    text: '#f8f5ee',
    accent: '#e5a93c',
  },
  north_american_metro: {
    bg: '#0b5a3d',
    border: '#f2f5f8',
    text: '#ffffff',
    accent: '#d6e4dc',
  },
  andean_highland: {
    bg: '#3f221e',
    border: '#e4c9a6',
    text: '#faf5ef',
    accent: '#e5a93c',
  },
  amazon_riverfront: {
    bg: '#144432',
    border: '#d9e3d5',
    text: '#f5f8f4',
    accent: '#d6b45c',
  },
  coastal_village: {
    bg: '#10545d',
    border: '#e6f2f4',
    text: '#ffffff',
    accent: '#e5c267',
  },
};

function drawStreetBladeTexture(
  streetName: string,
  districtTag: string,
  palette: SignPalette,
  bag: SignageResourceBag,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle metallic sheen gradient
    const sheen = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Crisp reflective inset border
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    // Street name (auto-scaled to fit cleanly without clipping)
    const display = streetName.toUpperCase();
    let fontSize = 46;
    ctx.font = `700 ${fontSize}px 'Barlow Condensed', 'Segoe UI', sans-serif`;
    while (ctx.measureText(display).width > canvas.width - 48 && fontSize > 24) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px 'Barlow Condensed', 'Segoe UI', sans-serif`;
    }
    ctx.fillStyle = palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(display, canvas.width * 0.5, 52);

    // Compact city/district footer line
    ctx.fillStyle = palette.accent;
    ctx.font = `600 20px 'Plus Jakarta Sans', 'Segoe UI', sans-serif`;
    ctx.fillText(districtTag.toUpperCase(), canvas.width * 0.5, 97);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  bag.textures.push(tex);
  return tex;
}

/**
 * Creates a grounded physical 3D corner street signpost with two perpendicular
 * beveled street-name blades mounted on a galvanized steel post.
 */
export function createCornerStreetSign(
  streetA: string,
  streetB: string | null,
  districtTag: string,
  style: ArchitecturalStyle,
  poleMat: THREE.Material,
  bag: SignageResourceBag,
): THREE.Group {
  const group = new THREE.Group();
  const palette = STYLE_SIGN_PALETTES[style];

  // Cast base collar & vertical galvanized pole (3.25 m tall, realistic street scale)
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.35, 8);
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.055, 3.25, 8);
  const capGeo = new THREE.SphereGeometry(0.072, 8, 6);
  bag.geometries.push(baseGeo, poleGeo, capGeo);

  const base = new THREE.Mesh(baseGeo, poleMat);
  base.position.y = 0.175;
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 1.625;
  pole.castShadow = true;
  const cap = new THREE.Mesh(capGeo, poleMat);
  cap.position.y = 3.28;
  group.add(base, pole, cap);

  const buildBlade = (name: string, heightY: number, rotY: number): void => {
    const tex = drawStreetBladeTexture(name, districtTag, palette, bag);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.15,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.45,
      metalness: 0.55,
    });
    bag.materials.push(faceMat, edgeMat);

    // 1.18 m wide × 0.29 m tall × 0.026 m thick readable from 25 m away
    const bladeGeo = new THREE.BoxGeometry(1.18, 0.29, 0.026);
    bag.geometries.push(bladeGeo);
    const blade = new THREE.Mesh(bladeGeo, [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      faceMat,
      faceMat,
    ]);
    blade.position.y = heightY;
    blade.rotation.y = rotY;
    blade.castShadow = true;
    group.add(blade);
  };

  // Blade A oriented along East–West, Blade B perpendicular along North–South
  buildBlade(streetA, 2.98, 0);
  if (streetB && streetB !== streetA) {
    buildBlade(streetB, 2.66, Math.PI * 0.5);
  }

  return group;
}

/**
 * Creates a physical architectural bronze-and-obsidian heritage plaque lectern
 * placed next to real-world landmarks (cathedrals, bridges, lighthouses, plazas).
 */
export function createLandmarkPlaque(
  landmark: LandmarkSpec,
  poleMat: THREE.Material,
  bag: SignageResourceBag,
): THREE.Group {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0e141d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Warm bronze double border
    ctx.strokeStyle = '#d4a146';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.strokeStyle = 'rgba(212, 161, 70, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    // Category tag
    ctx.fillStyle = '#e5a93c';
    ctx.font = `700 19px 'JetBrains Mono', monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`LANDMARK · ${landmark.kind.toUpperCase()}`, 34, 30);

    // Title
    let titleSize = 40;
    ctx.font = `700 ${titleSize}px 'Barlow Condensed', 'Segoe UI', sans-serif`;
    while (ctx.measureText(landmark.name).width > canvas.width - 68 && titleSize > 24) {
      titleSize -= 2;
      ctx.font = `700 ${titleSize}px 'Barlow Condensed', 'Segoe UI', sans-serif`;
    }
    ctx.fillStyle = '#f4f6f9';
    ctx.fillText(landmark.name, 34, 62);

    // Subtitle
    ctx.fillStyle = '#a8b7c9';
    ctx.font = `600 20px 'Plus Jakarta Sans', 'Segoe UI', sans-serif`;
    ctx.fillText(landmark.subtitle, 34, 112);

    // Divider line
    ctx.fillStyle = 'rgba(229, 169, 60, 0.45)';
    ctx.fillRect(34, 144, canvas.width - 68, 2);

    // Wrapped description (2 lines)
    ctx.fillStyle = '#d6dee8';
    ctx.font = `400 18px 'Plus Jakarta Sans', 'Segoe UI', sans-serif`;
    const words = landmark.description.split(' ');
    let line = '';
    let lineY = 158;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > canvas.width - 72 && line) {
        ctx.fillText(line, 34, lineY);
        line = word;
        lineY += 25;
        if (lineY > 210) break;
      } else {
        line = test;
      }
    }
    if (line && lineY <= 215) {
      ctx.fillText(line, 34, lineY);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  bag.textures.push(tex);

  const plaqueMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.48,
    metalness: 0.25,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x7b5c2e,
    roughness: 0.38,
    metalness: 0.72,
  });
  bag.materials.push(plaqueMat, bronzeMat);

  // Twin steel legs + angled heritage display board (1.72 m wide × 0.86 m tall)
  const legGeo = new THREE.CylinderGeometry(0.045, 0.055, 1.55, 8);
  const boardGeo = new THREE.BoxGeometry(1.72, 0.86, 0.06);
  bag.geometries.push(legGeo, boardGeo);

  for (const lx of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(legGeo, poleMat);
    leg.position.set(lx, 0.78, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  const board = new THREE.Mesh(boardGeo, [
    bronzeMat,
    bronzeMat,
    bronzeMat,
    bronzeMat,
    plaqueMat,
    plaqueMat,
  ]);
  board.position.set(0, 1.52, 0);
  board.castShadow = true;
  group.add(board);

  return group;
}

/**
 * Creates a crisp diegetic 3D aerial world marker sprite for real cities, towns,
 * villages, and natural landmarks visible while flying above regional landscapes.
 */
export function createAerialLandmarkSprite(
  title: string,
  subtitle: string,
  accentHex: string,
  bag: SignageResourceBag,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // High-contrast obsidian plaque with crisp left accent bar & subtle rim
    ctx.fillStyle = 'rgba(7, 11, 18, 0.92)';
    ctx.fillRect(14, 12, canvas.width - 28, 96);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(14, 12, canvas.width - 28, 96);

    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 12, 10, 96);

    // Downward pointer pin
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.5 - 10, 108);
    ctx.lineTo(canvas.width * 0.5 + 10, 108);
    ctx.lineTo(canvas.width * 0.5, 132);
    ctx.closePath();
    ctx.fillStyle = accentHex;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 38px 'Barlow Condensed', 'Segoe UI', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 38, 22, canvas.width - 66);

    ctx.fillStyle = '#cdd6e3';
    ctx.font = `600 22px 'Plus Jakarta Sans', 'Segoe UI', sans-serif`;
    ctx.fillText(subtitle, 38, 68, canvas.width - 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  bag.textures.push(tex);

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    opacity: 0.96,
  });
  bag.materials.push(mat);

  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 5;
  return sprite;
}
