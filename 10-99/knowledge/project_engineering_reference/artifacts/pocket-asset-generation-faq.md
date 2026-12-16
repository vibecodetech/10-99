# Pocket Dimension — code-generated asset FAQ

[R253 audit](r253-forest.md) · [Hub](../README.md) · [In-game FAQ](../../../../src/pocket/pocketFaq.ts) · [Recipe contract](../../../../src/pocket/generated/recipe.ts) · [Generator registry](../../../../src/pocket/generated/registry.ts)

## What should a code-generating AI produce?
A small collection of TypeScript modules with exact paths, truthful headers, explicit exports, meaningful comments and one narrow responsibility per file. Use Three.js already pinned by the project. A generator must return an owned THREE.Group or mesh hierarchy; it must not create a renderer, camera, global animation loop, browser listeners, storage writes or external network requests. Use local metric right-handed Y-up coordinates, with the root pivot at a documented construction datum. Separate pure seeded layout, geometry, materials, collision plan, LOD plan and independent tests. Include exact input provenance and distinguish fictional, estimated and measured data.

## Can I paste arbitrary JavaScript into the editor?
No. Import is validated workspace JSON; executable source is reviewed and compiled into the registered native generator catalogue. Never use eval, Function, remote scripts or imported URLs. A new generator requires a versioned recipe ID, bounded inputs, deterministic construction, disposal ownership and test evidence. Existing JSON must retain its meaning across versions; incompatible geometry changes require a new recipe version. The R253 forest is the first reviewed generator, not an arbitrary-code sandbox.

## Example 1 — importable workspace
Save the following as a .pocket.json file and use Import workspace. The existing importer makes independent IDs.

```json
{
  "schema": 1,
  "id": "example-forest",
  "name": "My forest",
  "kind": "environment",
  "revision": 0,
  "objects": [{
    "id": "forest-root",
    "name": "One-acre forest",
    "shape": "generated",
    "position": [0, 0, 0],
    "rotation": [0, 0, 0],
    "size": [1, 1, 1],
    "color": "#ffffff",
    "roughness": 0.9,
    "metalness": 0,
    "recipe": {
      "id": "procedural-forest-v1",
      "seed": 1099,
      "trees": 42,
      "bamboo": 24,
      "stumps": 8,
      "rocks": 55,
      "grass": 28000,
      "puddles": 16
    }
  }]
}
```

Counts are attempt budgets; trail and spacing filters can reduce them. Generated size is a dimensionless creative scale, while primitive size is metres. Color/roughness/metalness fields remain in the object contract but the generated environment uses its own layer materials. One generated environment per environment workspace. All other primitive controls and save/copy/undo/export remain available.

## Example 2 — reviewed generator source pattern
The following is an illustrative source module, not a runtime-importable script.

```ts
import * as THREE from 'three';
export function buildExample(): THREE.Group {
  // Local metric geometry, no camera or renderer.
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(10, 6, 8),
    new THREE.MeshStandardMaterial({ color: 0xaaa49a })
  );
  mesh.position.y = 3; // bottom sits at Y = 0
  group.add(mesh);
  return group;
}
```

## Example 3 — prompt for an asset-generating AI
Create a reviewed native 10-99 TypeScript asset generator for a 12 m × 8 m × 6 m building. Return a THREE.Group in local metres, Y-up, with a documented ground pivot, separate walls, openings, roofs, floors and collision plan. Use a versioned deterministic recipe, bounded parameters and existing dependencies. Do not own rendering, browser state or network. Provide source provenance, component dimensions, LOD plan, independent mesh/collision tests, cleanup and a GLB-compatible static export. Label all unknown dimensions and do not place fictional geometry at real coordinates. Follow the repository SRP, headers, comments and test-registration rules.

## How do I control and export an environment?
Create New one-acre forest or open the direct template preview. Select the root; edit name, XYZ position, rotation, creative scale, seed and layer counts. Use orbit/pan/zoom, Frame scene, Toggle grid, Wireframe, Enter forest trail and Enable free flight (focus viewport; WASD, Q/E or Space/Ctrl, Shift boost). Save, reopen, duplicate the whole workspace, undo/redo object edits, publish a local snapshot, export JSON or GLB. GLB is static; instance color fidelity and round-trip still require browser testing. Individual generated trees and leaves are not yet independently editable. Free flight is not physical player simulation.

## How do I place an environment on Earth?
Only after source and location review: WGS84 anchor, ENU orientation, terrain ownership, source-derived vegetation, mesh/collision parity, physical traversal, streaming/LOD, budget and rollback acceptance. This fictional forest is intentionally isolated from real Earth. Local publication is not authenticated Earth publication.


## R254 — Why does another AI generate a different scene from my JSON?

The .pocket.json file is an editable recipe, not a complete model. It refers to the exact compiled generator version and records its seed, parameters, dimensions and transforms. Another AI cannot reconstruct the same mesh, instance transforms, colors, materials or terrain from these inputs alone. Do not ask an AI to invent the geometry. Use **Export complete scene JSON** for a self-contained static Three.js scene, including actual authored mesh buffers, indices, vertex colors, instance matrices/colors, materials, background, lights, camera and renderer metadata. The snapshot excludes editor selection/grid helpers and normalizes wireframe to authored solid materials. Its userData.pocketScene contains the exact validated recipe and source release for provenance, not an instruction to regenerate. Existing .pocket.json remains the editable input and is not replaced.

### Example — load the exported scene directly

Use the same Three.js revision as userData.pocketScene.threeRevision (R254 uses project-pinned three 0.186.x). With a local file picker and a matching Three.js module:

```js
import * as THREE from 'three';

async function preview(file, host) {
  const data = JSON.parse(await file.text());
  const scene = new THREE.ObjectLoader().parse(data);
  const meta = scene.userData.pocketScene;
  if (meta.format !== '10-99.three-scene' ||
      meta.threeRevision !== THREE.REVISION) {
    throw new Error('Use the matching 10-99 Three.js revision');
  }
  const camera = scene.getObjectByProperty('uuid', meta.cameraUuid);
  if (!(camera instanceof THREE.PerspectiveCamera)) {
    throw new Error('Snapshot camera missing');
  }
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    logarithmicDepthBuffer: meta.renderer.logarithmicDepthBuffer
  });
  renderer.toneMapping = meta.renderer.toneMapping;
  renderer.toneMappingExposure = meta.renderer.toneMappingExposure;
  renderer.outputColorSpace = meta.renderer.outputColorSpace;
  const width = Math.max(1, host.clientWidth);
  renderer.setSize(width, width / camera.aspect);
  host.append(renderer.domElement);
  renderer.render(scene, camera);
  // Caller owns renderer, scene and eventual disposal.
}
```

Prompt for an external AI: "Load the provided complete Three.js scene JSON using ObjectLoader.parse with the recorded Three.js revision. Do not create a new procedural forest, reinterpret counts, replace meshes, simplify leaves or change materials. Use the recorded camera, lights, background and renderer settings. Report unsupported features explicitly." A different renderer can still change pixels, shadows, transparency, color management and lighting. For interchange with other engines use GLB, which is a separate export and does not promise identical rendering or instance color support. The .scene.json snapshot is not admitted by the editable recipe importer. The runtime does not execute uploaded code.

## How do I read a static transform in R255?

After ObjectLoader.parse, call scene.updateMatrixWorld(true). Read the authored nodes’ matrix or matrixWorld. Their automatic local updates are disabled to avoid precision loss. Calling updateMatrix() will overwrite the stored matrix with the default editable transform. Use the recipe for editing. The inspection camera is independent. See the [decision and test](r255-release.md).

## R256 individual assets

Choose View tidal shore and click a plant or select one of the four catalogue buttons. Save as individual asset creates an independent workspace and library entry in one transaction. Use Insert in another environment. Add to Earth saves a conditional local visual record. Shared publication and collision remain open. See [habitat rules and native examples](r256.md).
