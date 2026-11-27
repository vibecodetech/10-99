/**
 * NARCO System B — Runtime External Geographical Network Guard
 *
 * Purpose:
 *   Enforces and audits NARCO's mandatory Runtime Independence requirement:
 *   zero runtime network calls to external geographical providers (OSM tiles,
 *   Overpass, Nominatim, Esri, AWS Terrarium DEM, Mapbox, Google Maps, etc.).
 * Responsibilities:
 *   - Instrument `window.fetch`, `XMLHttpRequest.prototype.open`, and
 *     `HTMLImageElement.prototype.src` at boot.
 *   - Classify same-origin NARCO repository loads (`/narco-world/...`) vs.
 *     external geographical provider hosts.
 *   - Support an explicit "External Provider Outage / Block Mode" that actively
 *     rejects any external geographical request to prove total independence.
 * Dependencies:
 *   - `./worldRegistryTypes.ts`.
 * Invariants:
 *   - Installed once at startup before scene/UI initialization.
 *   - Never interferes with same-origin NARCO assets, Vite dev assets, or
 *     non-geographical XR runtime files.
 * Limitations:
 *   - Monitors browser JS network channels (`fetch`, `XHR`, `Image.src`).
 */

import type {
  ExternalGeoRequestEvent,
  RuntimeNetworkGuardStats,
} from './worldRegistryTypes';

const EXTERNAL_GEO_HOST_PATTERNS: RegExp[] = [
  /openstreetmap\.org/i,
  /overpass-api\.de/i,
  /overpass\.kumi\.systems/i,
  /nominatim\./i,
  /arcgisonline\.com/i,
  /arcgis\.com/i,
  /elevation-tiles-prod/i,
  /tile\.opentopomap\.org/i,
  /tiles\.stadiamaps\.com/i,
  /cartocdn\.com/i,
  /mapbox\.com/i,
  /maps\.googleapis\.com/i,
  /geofabrik\.de/i,
  /opentopodata\.org/i,
];

function isExternalGeoUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    return false;
  }
  try {
    const resolved = new URL(rawUrl, window.location.origin);
    if (resolved.origin === window.location.origin) return false;
    return EXTERNAL_GEO_HOST_PATTERNS.some((rx) => rx.test(resolved.href));
  } catch {
    return false;
  }
}

function isSameOriginNarcoRepo(rawUrl: string): boolean {
  try {
    const resolved = new URL(rawUrl, window.location.origin);
    return (
      resolved.origin === window.location.origin &&
      resolved.pathname.startsWith('/narco-world/')
    );
  } catch {
    return false;
  }
}

class RuntimeNetworkGuard {
  private installed = false;
  private blockExternalGeoHosts = true;
  private sameOriginNarcoLoads = 0;
  private externalGeoAttempts = 0;
  private externalGeoBlocked = 0;
  private recentExternalEvents: ExternalGeoRequestEvent[] = [];
  private listeners = new Set<() => void>();

  private fetchPatched = false;

  install(): void {
    if (this.installed || typeof window === 'undefined') return;
    this.installed = true;
    this.fetchPatched = this.patchFetch();
    this.patchXhr();
    this.patchImageSrc();
    if (!this.fetchPatched) {
      this.installResourceObserverFallback();
    }
  }

  setBlockExternalGeoHosts(enabled: boolean): void {
    this.blockExternalGeoHosts = enabled;
    this.emit();
  }

  getStats(): RuntimeNetworkGuardStats {
    return {
      installed: this.installed,
      blockExternalGeoHosts: this.blockExternalGeoHosts,
      sameOriginNarcoLoads: this.sameOriginNarcoLoads,
      externalGeoAttempts: this.externalGeoAttempts,
      externalGeoBlocked: this.externalGeoBlocked,
      recentExternalEvents: [...this.recentExternalEvents],
    };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const cb of this.listeners) cb();
  }

  private recordExternal(
    channel: 'fetch' | 'xhr' | 'image',
    url: string,
    blocked: boolean
  ): void {
    this.externalGeoAttempts++;
    if (blocked) this.externalGeoBlocked++;
    this.recentExternalEvents.unshift({
      timestamp: Date.now(),
      channel,
      url,
      blocked,
    });
    if (this.recentExternalEvents.length > 20) {
      this.recentExternalEvents.length = 20;
    }
    this.emit();
  }

  private patchFetch(): boolean {
    if (typeof window.fetch !== 'function') return false;
    const nativeFetch = window.fetch.bind(window);
    const wrappedFetch = (
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;

      if (isSameOriginNarcoRepo(url)) {
        this.sameOriginNarcoLoads++;
        this.emit();
      } else if (isExternalGeoUrl(url)) {
        const shouldBlock = this.blockExternalGeoHosts;
        this.recordExternal('fetch', url, shouldBlock);
        if (shouldBlock) {
          return Promise.reject(
            new Error(
              `[NARCO Runtime Independence Guard] Blocked external geographical fetch: ${url}`
            )
          );
        }
      }
      return nativeFetch(input, init);
    };

    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
      if (!desc || desc.writable || desc.set) {
        window.fetch = wrappedFetch;
        return true;
      }
      if (desc.configurable) {
        Object.defineProperty(window, 'fetch', {
          configurable: true,
          enumerable: desc.enumerable ?? true,
          get: () => wrappedFetch,
        });
        return true;
      }
    } catch {
      // Fall through to PerformanceObserver audit fallback below.
    }
    return false;
  }

  private installResourceObserverFallback(): void {
    if (typeof PerformanceObserver === 'undefined') return;
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const url = entry.name;
          if (!url) continue;
          const initiator =
            (entry as PerformanceResourceTiming).initiatorType || '';
          if (initiator !== 'fetch') continue;
          if (isSameOriginNarcoRepo(url)) {
            this.sameOriginNarcoLoads++;
            this.emit();
          } else if (isExternalGeoUrl(url)) {
            this.recordExternal('fetch', url, false);
          }
        }
      });
      observer.observe({type: 'resource', buffered: true});
    } catch {
      // Ignore if PerformanceObserver resource monitoring is unsupported.
    }
  }

  private patchXhr(): void {
    try {
      const origOpen = XMLHttpRequest.prototype.open;
      const guard = this;
      XMLHttpRequest.prototype.open = function patchedOpen(
        method: string,
        url: string | URL,
        async?: boolean,
        username?: string | null,
        password?: string | null
      ): void {
        const urlStr = typeof url === 'string' ? url : url.href;
        if (isSameOriginNarcoRepo(urlStr)) {
          guard.sameOriginNarcoLoads++;
          guard.emit();
        } else if (isExternalGeoUrl(urlStr)) {
          const shouldBlock = guard.blockExternalGeoHosts;
          guard.recordExternal('xhr', urlStr, shouldBlock);
          if (shouldBlock) {
            throw new Error(
              `[NARCO Runtime Independence Guard] Blocked external geographical XHR: ${urlStr}`
            );
          }
        }
        return origOpen.call(this, method, url, async ?? true, username, password);
      };
    } catch {
      // Ignore if XHR prototype is frozen by host environment.
    }
  }

  private patchImageSrc(): void {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(
        HTMLImageElement.prototype,
        'src'
      );
      if (
        !descriptor ||
        !descriptor.configurable ||
        !descriptor.set ||
        !descriptor.get
      ) {
        return;
      }
      const origSet = descriptor.set;
      const origGet = descriptor.get;
      const guard = this;

      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true,
        enumerable: descriptor.enumerable,
        get() {
          return origGet.call(this);
        },
        set(value: string) {
          if (isSameOriginNarcoRepo(value)) {
            guard.sameOriginNarcoLoads++;
            guard.emit();
          } else if (isExternalGeoUrl(value)) {
            const shouldBlock = guard.blockExternalGeoHosts;
            guard.recordExternal('image', value, shouldBlock);
            if (shouldBlock) {
              return;
            }
          }
          origSet.call(this, value);
        },
      });
    } catch {
      // Ignore if HTMLImageElement.prototype.src is locked by host environment.
    }
  }
}

export const runtimeNetworkGuard = new RuntimeNetworkGuard();
