/**
 * File: src/planet/residentAssetSignature.ts — exact resident signature comparison.
 * L3 derived residency identity; owns no meshes, physics, sources or persistence.
 * Depends on ECMAScript string equality; consumed by narcoChunk3dManager.ts and
 * tests/resident-asset-signature.ts. Public ResidentAssetSignature and sameResidentAssetSignature.
 * Components: local serialized inputs with a fixed context placeholder, shared
 * serialized building context, and serialized per-chunk access-road context.
 * Units: exact UTF-16 JSON strings, not hashes or measurements. Immutable tuple;
 * no IO, callbacks, allocation on comparison, normalization or lossy digest.
 * Equivalent to equality of the previous nested JSON strings for these inputs.
 * Missing prior/next identity never authorizes retention; physical revision and
 * dependency trace admission remain separate manager responsibilities.
 * Knowledge r195-resident-signature-audit.md; tests/resident-asset-signature.ts;
 * CHANGELOG pending R196. Status: staged, scoped parity only.
 */
export type ResidentAssetSignature=readonly[local:string,buildings:string,accessRoads:string];

/** Compare all three exact strings without re-escaping shared context per chunk. */
export function sameResidentAssetSignature(a:ResidentAssetSignature|undefined,b:ResidentAssetSignature|undefined):boolean{
 return a!==undefined&&b!==undefined&&(a===b||(a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]));
}
