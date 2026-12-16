/**
 * File: src/pocket/pocketFaq.ts — in-game code-generated asset FAQ.
 * Owns read-only help and copyable examples; no execution, persistence or network.
 * Depends on generated/recipe.ts; consumer pocketStudio.ts. SI units, local Y-up.
 * Example JSON is admitted by the same model validator. Source code is illustrative
 * engineering input only; arbitrary JS/TS upload execution is deliberately unsupported.
 * Knowledge: artifacts/pocket-asset-generation-faq.md. Status: R256 implemented.
 * R256 implemented. Local asset selection and placement integration.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import {defaultForest} from './generated/recipe.ts';
export const exampleWorkspace={
  schema:1,id:'example-forest',name:'My forest',kind:'environment',revision:0,
  objects:[{id:'forest-root',name:'One-acre forest',shape:'generated',position:[0,0,0],
    rotation:[0,0,0],size:[1,1,1],color:'#ffffff',roughness:.9,metalness:0,recipe:defaultForest()}]
};
export function showPocketFaq(host:HTMLElement):void{
  const dialog=document.createElement('dialog');dialog.className='pd-faq';
  function add<K extends keyof HTMLElementTagNameMap>(tag:K,value:string){const e=document.createElement(tag);e.textContent=value;dialog.append(e);return e;}
  add('h2','Pocket Dimension — asset generation FAQ');
  for(const [q,a] of [
    ['How do I create an environment with code?','Ask for a deterministic TypeScript generator that returns an owned THREE.Group in local metres, Y-up. Use the shared renderer, camera, asset registry and lifecycle; do not create your own app, global listeners or animation loop. Submit code for repository review and testing before registration.'],
    ['Can I paste and execute arbitrary JavaScript?','No. The importer accepts validated workspace JSON, not executable scripts. A new generator needs a reviewed, versioned recipe ID and a compiled native module. This prevents arbitrary code from reading saves or mutating the game.'],
    ['How do I load the first forest?','Choose New one-acre forest in Dimensions. Select the forest root to adjust its position, rotation, scale, seed and layer attempt counts. Save, undo/redo, reopen, publish a local snapshot or export.'],
    ['How do I inspect a scene?','Orbit with left drag, pan with right drag and zoom with scroll. Enable free flight, focus the viewport, then WASD, Q/E or Ctrl/Space; Shift boosts speed. Frame scene or Enter forest trail to reset the view. Flight is not physical player simulation.'],
    ['What does an environment export include?','The authored root, terrain, trail, puddles, botanical meshes, grass and rocks. GLB exports static geometry/materials. Editable recipe JSON stores only the versioned generator inputs; it cannot reproduce the forest in an unrelated generator. Complete scene JSON embeds the actual geometry, instances, materials, camera and lights. Load it with Three.js ObjectLoader, not an AI rewrite. Pixel-identical rendering requires matching renderer settings and hardware.'],
    ['How do I reuse a plant?', 'Choose View tidal shore, click a tree or grass tuft and select Save as individual asset. Insert its saved copy into any open environment. The coastal catalogue also works in an empty studio.'],
    ['Can I place an asset on Earth?', 'Add to Earth stores a visual placement in this browser. Choose coordinates, biome and habitat. Reopen Earth at that location. Incompatible sites and occupied footprints are skipped. Remove entries in Local Earth placements. These records do not change shared world data or collision.'],
  ]){add('h3',q);add('p',a);}
  add('h3','Example 1 — importable environment workspace JSON');
  add('pre',JSON.stringify(exampleWorkspace,null,2));
  add('h3','Example 2 — load complete scene JSON (no procedural regeneration)');
  add('pre',[
    "import * as THREE from 'three';",
    "const scene = new THREE.ObjectLoader().parse(JSON.parse(fileText));",
    "const meta = scene.userData.pocketScene;",
    "const camera = scene.getObjectByProperty('uuid', meta.cameraUuid);",
    "// Use the matching THREE.REVISION and supplied camera and renderer settings.",
    "// Render this scene directly; do not reconstruct trees from the recipe."
  ].join('\n'));
  add('h3','Example 3 — reviewed generator source pattern');
  add('pre',[
    "import * as THREE from 'three';",
    '// Return owned geometry; the host supplies rendering and cleanup.',
    'export function buildExample(): THREE.Group {',
    '  const group = new THREE.Group();',
    '  const mesh = new THREE.Mesh(',
    '    new THREE.BoxGeometry(10, 6, 8),',
    '    new THREE.MeshStandardMaterial({ color: 0xaaa49a })',
    '  );',
    '  mesh.position.y = 3; // ground at local Y = 0',
    '  group.add(mesh);',
    '  return group;',
    '}'
  ].join('\n'));
  add('p','For new generator types, submit the source, recipe schema, limits, deterministic tests, asset provenance, independent collision/LOD plan and cleanup contract. Never load external geography during gameplay.');
  const close=add('button','Close FAQ');close.type='button';close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});host.append(dialog);dialog.showModal();
}
