/**
 * Purpose: convert elapsed render time into bounded fixed-duration character steps.
 * Responsibility: timing only; input, collision, camera and rendering are consumers.
 * Invariants: fixed step, bounded catch-up, explicit overload accounting.
 * Non-responsibility: pause policy and world loading belong to the scene orchestrator.
 */
export class FixedStepClock {
  readonly stepSeconds = 1 / 60;
  readonly maxStepsPerFrame = 15;
  simulatedSeconds = 0;
  droppedSeconds = 0;
  private pendingSeconds = 0;

  advance(elapsedSeconds: number): number {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return 0;
    const budget = this.stepSeconds * this.maxStepsPerFrame;
    const accepted = Math.min(elapsedSeconds, budget);
    this.droppedSeconds += elapsedSeconds - accepted;
    this.pendingSeconds += accepted;
    const steps = Math.min(this.maxStepsPerFrame, Math.floor((this.pendingSeconds + 1e-10) / this.stepSeconds));
    this.pendingSeconds = Math.max(0, this.pendingSeconds - steps * this.stepSeconds);
    this.simulatedSeconds += steps * this.stepSeconds;
    return steps;
  }

  resetPending(): void {
    this.pendingSeconds = 0;
  }
}
