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
