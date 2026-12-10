/**
 * File: src/planet/xrEntryRequest.ts — managed XR title-entry request ownership.
 * L3 lifecycle coordination; owns one request and its subscriptions, not the
 * headset session, renderer, actor pose or geographical assets. Injected SDK
 * start/subscription contract; consumer xrSessionBridge.ts. Session identities
 * are weakly retained to distinguish custom entry from external SDK events.
 * Public request, ownsSession and dispose; no coordinates or time units.
 * One pending request; success only after the SDK start event; explicit errors
 * propagate. Disposal detaches callbacks and resolves false, not transport abort.
 * Tests tests/xr-entry-request.ts; gameplay.md, validation.md, CHANGELOG R102.
 * Status implemented; headset acceptance NOT VERIFIED.
 */
type Subscribe = (started: (session: object) => void, failed: (error: unknown) => void) => () => void;

export class XrEntryRequest {
  private pending: (() => void) | null = null;
  private disposed = false;
  private readonly sessions = new WeakSet<object>();

  /** SDK notifications may reach the scene before or after this adapter's listener. */
  ownsSession(session?: object): boolean {
    return this.pending !== null || (session !== undefined && this.sessions.has(session));
  }

  request(start: () => void, subscribe: Subscribe): Promise<boolean> {
    if (this.disposed || this.pending) return Promise.resolve(false);
    return new Promise<boolean>((resolve, reject) => {
      let cleanup = () => {};
      let settled = false;
      // Remove subscriptions and ownership before resolving; ignore late events.
      const finish = (complete: () => void): void => {
        if (settled) return;
        settled = true;
        this.pending = null;
        cleanup();
        complete();
      };
      this.pending = () => finish(() => resolve(false));
      try {
        cleanup = subscribe(session => {
          if (settled) return;
          this.sessions.add(session);
          finish(() => resolve(true));
        }, error => finish(() => reject(error)));
        // A synchronous subscription callback may have already settled the request.
        if (settled) cleanup(); else start();
      } catch (error) {
        finish(() => reject(error));
      }
    });
  }

  /** Retire the UI request; the SDK remains responsible for ending its session. */
  dispose(): void {
    this.disposed = true;
    this.pending?.();
  }
}
