/**
 * File: src/pocket/pocketSnapshotNumbers.ts — finite JSON numeric sequence contract.
 * Owns exact numeric preservation checks; no scene, renderer, persistence or Earth state.
 * Consumers: pocketSceneSnapshot.ts, tests/pocket-snapshot-numbers.ts, tests/pocket-scene-snapshot.ts.
 * IEEE-754 values in caller units. JSON has one canonical zero; +0 and -0 are equivalent.
 * All other finite numbers compare exactly; no rounding, tolerance or nonfinite coercion.
 * Throws with component index on invalid or changed data; deterministic, no side effects.
 * Knowledge: artifacts/r255-export-recovery.md. Status: R255 implemented.
 * Audit, ADR and tests: 10-99/knowledge/project_engineering_reference/artifacts/r255-release.md
 * Release history: CHANGELOG.md. Synchronous per-call checks throw on contract violation.
 */
// Reject invalid components at the export boundary. No external dependencies.
export function assertFiniteNumbers(values:ArrayLike<number>,label:string):void{
  // JSON.stringify otherwise converts nonfinite numbers to null, which typed-array loaders may coerce.
  for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i]))throw Error(label+' nonfinite component '+i);
}
// Length must match before pairwise comparison to detect truncated payloads.
export function assertExactJsonNumbers(expected:ArrayLike<number>,actual:ArrayLike<number>,label:string):void{
  if(expected.length!==actual.length)throw Error(label+' numeric length mismatch');
  // Numeric equality deliberately treats signed zeros equally; every nonzero difference fails.
  for(let i=0;i<expected.length;i++){
    const a=expected[i],b=actual[i];
    if(!Number.isFinite(a)||!Number.isFinite(b))throw Error(label+' nonfinite component '+i);
    if(a!==b)throw Error(label+' changed component '+i+': '+a+' -> '+b);
  }
}
