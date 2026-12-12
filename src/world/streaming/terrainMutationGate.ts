/**
 * File: src/world/streaming/terrainMutationGate.ts — synchronous terrain lifecycle admission.
 * L3 ownership guard; owns mutation phase and terminal disposal state only.
 * Non-responsibilities: scheduling, meshes, disposal execution, leases, L2 assets.
 * Depends on ECMAScript; consumers src/planet/terrainQuadtree.ts and
 * tests/terrain-mutation-gate.ts. Exports TerrainMutationGate; units: none.
 * Contract: one synchronous owner; reject callback reentry; recover idle after
 * nonterminal failures; disposal is terminal even if cleanup reports errors.
 * Repeated terminal disposal is an explicit no-op; in-flight disposal is rejected.
 * Deterministic, no IO, no asynchronous callbacks; read-only diagnostics remain caller-owned.
 * Tests: tests/terrain-mutation-gate.ts, tests/terrain-cache-cleanup.ts,
 * tests/terrain-cache-coarse-reclamation.ts. KB r188-terrain-lifecycle-audit.md.
 * CHANGELOG.md: R188 candidate, scheduled R190 publication; integration pending.
 */
type MutationPhase = 'streaming' | 'cleanup' | 'presentation';
type LifecycleState = 'idle' | MutationPhase | 'disposed';

export class TerrainMutationGate {
  private state: LifecycleState = 'idle';

  /** Do not let synchronous renderer/provider callbacks acquire the same owner. */
  assertIdle(): void {
    if (this.state === 'disposed') throw Error('Terrain lifecycle disposed');
    if (this.state !== 'idle') throw Error(`Terrain ${this.state === 'cleanup' ? 'cache cleanup' : this.state} in progress`);
  }

  /** Nonterminal failures leave the owner available for explicit recovery. */
  run<T>(phase: MutationPhase, action: () => T): T {
    this.assertIdle();
    this.state = phase;
    try { return action(); } finally { this.state = 'idle'; }
  }

  /** Keep the gate held through both geometry and material disposal notifications. */
  dispose(action: () => void): void {
    if (this.state === 'disposed') return;
    this.assertIdle();
    this.state = 'cleanup';
    try { action(); } finally { this.state = 'disposed'; }
  }
}
