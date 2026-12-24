import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION } from '../data/changelog';
import { timeoutSignal } from '../utils/net';

const CHECK_INTERVAL_MS = 60_000;
export const VERSION_RE = /^v?(\d{1,3}\.\d{1,3}\.\d{1,3})$/;

export function normalizeVersion(v: string): string | null {
  const match = v.trim().match(VERSION_RE);
  return match ? `v${match[1]}` : null;
}

export function parseSemver(v: string): [number, number, number] | null {
  const match = v.trim().match(VERSION_RE);
  if (!match) return null;
  const parts = match[1].split('.').map((p) => parseInt(p, 10));
  return [parts[0], parts[1], parts[2]];
}

export function isNewerVersion(remote: string, current: string): boolean {
  const r = parseSemver(remote);
  const c = parseSemver(current);
  if (!r || !c) return false;
  if (r[0] !== c[0]) return r[0] > c[0];
  if (r[1] !== c[1]) return r[1] > c[1];
  return r[2] > c[2];
}

export function useVersionCheck() {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);

  const checkNow = useCallback(async () => {
    try {
      // Ask the Service Worker (if any) to check for a new bundle in the background.
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        void reg?.update();
      }

      const baseUrl = import.meta.env.BASE_URL || '/';
      const res = await fetch(`${baseUrl}version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { pragma: 'no-cache', 'cache-control': 'no-cache' },
        signal: timeoutSignal(6000),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: unknown };
      if (typeof data.version === 'string') {
        const remote = normalizeVersion(data.version);
        const current = normalizeVersion(APP_VERSION);
        if (remote && current && isNewerVersion(remote, current)) {
          setAvailableVersion(remote);
        } else {
          setAvailableVersion(null);
        }
      }
    } catch {
      /* offline or dev server restarting — ignore */
    }
  }, []);

  useEffect(() => {
    void checkNow();
    const id = window.setInterval(() => void checkNow(), CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkNow();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [checkNow]);

  const applyUpdate = useCallback(async () => {
    setReloading(true);
    try {
      let keptActivePushSw = false;
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (r) => {
            // Keep the service worker registered if a Web Push subscription is active
            // so updating the app never silently breaks background notifications.
            let hasPush = false;
            try {
              hasPush = Boolean(await r.pushManager?.getSubscription());
            } catch {
              hasPush = false;
            }
            if (hasPush) {
              keptActivePushSw = true;
              await r.update().catch(() => undefined);
              r.waiting?.postMessage({ type: 'SKIP_WAITING' });
            } else {
              await r.unregister();
            }
          }),
        );
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        // Never delete Workbox's active precache while keeping the push Service Worker alive
        // (Workbox's cleanupOutdatedCaches() rotates revisions safely without wiping push-sw.js/icons).
        await Promise.all(
          keys
            .filter(
              (k) =>
                !keptActivePushSw ||
                (!k.startsWith('workbox-precache') && k !== 'ravioli-bg-state-v1'),
            )
            .map((k) => caches.delete(k)),
        );
      }
    } catch {
      /* ignore */
    }
    const url = new URL(window.location.href);
    url.searchParams.set('v', availableVersion ?? Date.now().toString());
    window.location.replace(url.toString());
  }, [availableVersion]);

  return { availableVersion, reloading, applyUpdate };
}
