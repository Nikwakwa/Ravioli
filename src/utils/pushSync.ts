import type { CatState } from '../types';
import { computeLiveStats } from './decayEngine';
import { timeoutSignal } from './net';
import {
  getNotificationAssetUrls,
  reconcileAlertedWithStats,
  type AlertedMap,
  type NotificationPrefs,
} from './notifications';

const LS_PUSH_ENDPOINT = 'ravioli:v1:push_endpoint';
const LS_PUSH_SUB_CACHE = 'ravioli:v1:push_sub_cache';

export interface PushSyncPayload {
  state: CatState;
  prefs: NotificationPrefs;
  alerted: AlertedMap;
  wokeUpAlerted: boolean;
}

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
  prefs: NotificationPrefs;
  cat_snapshot: CatState;
  alerted: AlertedMap;
  woke_up_alerted: boolean;
  app_url: string;
  icon_url: string;
  badge_url: string;
  updated_at: string;
}

interface CachedSubKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

let cachedSwReg: ServiceWorkerRegistration | null = null;
let memorySubCache: CachedSubKeys | null = null;

function getPushEnv(): { url: string; anonKey: string; vapidPublicKey: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
  if (!url || !anonKey || !vapidPublicKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    return { url: parsed.origin, anonKey, vapidPublicKey };
  } catch {
    return null;
  }
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isPushConfigured(): boolean {
  return getPushEnv() !== null;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Converts a URL-safe base64 VAPID public key into a Uint8Array for PushManager.subscribe. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/** Converts raw bytes into a URL-safe base64 string (no padding). */
export function bytesToBase64Url(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Normalizes standard or URL-safe base64 push keys into clean URL-safe base64. */
export function normalizePushKey(raw: string): string {
  return raw.trim().replace(/\s+/g, '').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractSubscriptionKeys(sub: PushSubscription): { p256dh: string; auth: string } | null {
  const json = typeof sub.toJSON === 'function' ? sub.toJSON() : undefined;
  let p256dh = json?.keys?.p256dh ? normalizePushKey(json.keys.p256dh) : '';
  let auth = json?.keys?.auth ? normalizePushKey(json.keys.auth) : '';

  if ((!p256dh || !auth) && typeof sub.getKey === 'function') {
    const rawP256dh = sub.getKey('p256dh');
    const rawAuth = sub.getKey('auth');
    if (!p256dh && rawP256dh) p256dh = bytesToBase64Url(rawP256dh);
    if (!auth && rawAuth) auth = bytesToBase64Url(rawAuth);
  }

  if (!p256dh || !auth) return null;
  return { p256dh, auth };
}

function hasMatchingServerKey(sub: PushSubscription, expectedKey: Uint8Array): boolean {
  const actualBuf = sub.options?.applicationServerKey;
  if (!actualBuf) return true;
  const actual = new Uint8Array(actualBuf);
  if (actual.length !== expectedKey.length) return false;
  for (let i = 0; i < actual.length; i += 1) {
    if (actual[i] !== expectedKey[i]) return false;
  }
  return true;
}

async function getReadyServiceWorker(timeoutMs = 8000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (cachedSwReg?.active) return cachedSwReg;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    if (reg) cachedSwReg = reg;
    return reg;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Pre-resolves the Service Worker registration so gesture-triggered subscribe() calls need zero awaits. */
export function warmPushRegistration(): void {
  if (!isPushSupported()) return;
  void getReadyServiceWorker();
}

export function buildPushRecord(
  endpoint: string,
  p256dh: string,
  auth: string,
  payload: PushSyncPayload,
  nowIso: string = new Date().toISOString(),
): PushSubscriptionRecord {
  const { icon, badge } = getNotificationAssetUrls();
  const appUrl =
    typeof window !== 'undefined' && window.location
      ? new URL(import.meta.env.BASE_URL || '/', window.location.origin).href
      : './';

  const refMs = Date.parse(nowIso);
  const live = computeLiveStats(payload.state, Number.isFinite(refMs) ? refMs : Date.now());
  const reconciledAlerted =
    live.isPaused || live.isDeceased
      ? payload.alerted
      : reconcileAlertedWithStats(live, payload.alerted);
  const wokeUpAlerted = live.isSleeping
    ? false
    : Boolean(payload.wokeUpAlerted || !payload.state.is_sleeping);

  return {
    endpoint,
    p256dh: normalizePushKey(p256dh),
    auth: normalizePushKey(auth),
    prefs: payload.prefs,
    cat_snapshot: payload.state,
    alerted: reconciledAlerted,
    woke_up_alerted: wokeUpAlerted,
    app_url: appUrl,
    icon_url: icon,
    badge_url: badge,
    updated_at: nowIso,
  };
}

function saveSubCache(sub: CachedSubKeys | null): void {
  memorySubCache = sub;
  try {
    if (typeof window === 'undefined') return;
    if (sub) {
      window.localStorage.setItem(LS_PUSH_ENDPOINT, sub.endpoint);
      window.localStorage.setItem(LS_PUSH_SUB_CACHE, JSON.stringify(sub));
    } else {
      window.localStorage.removeItem(LS_PUSH_ENDPOINT);
      window.localStorage.removeItem(LS_PUSH_SUB_CACHE);
    }
  } catch {
    // ignore storage errors
  }
}

function loadSubCache(): CachedSubKeys | null {
  if (memorySubCache) return memorySubCache;
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(LS_PUSH_SUB_CACHE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSubKeys>;
    if (
      typeof parsed.endpoint === 'string' &&
      parsed.endpoint.startsWith('https://') &&
      typeof parsed.p256dh === 'string' &&
      parsed.p256dh.length >= 20 &&
      typeof parsed.auth === 'string' &&
      parsed.auth.length >= 10
    ) {
      memorySubCache = {
        endpoint: parsed.endpoint,
        p256dh: parsed.p256dh,
        auth: parsed.auth,
      };
      return memorySubCache;
    }
  } catch {
    // ignore invalid cache
  }
  return null;
}

export function getSavedPushEndpoint(): string | null {
  if (memorySubCache) return memorySubCache.endpoint;
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(LS_PUSH_ENDPOINT);
  } catch {
    return null;
  }
}

function deleteRemoteEndpoint(env: { url: string; anonKey: string }, endpoint: string): void {
  if (!endpoint) return;
  void fetch(`${env.url}/rest/v1/rpc/delete_push_subscription`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.anonKey,
      Authorization: `Bearer ${env.anonKey}`,
    },
    body: JSON.stringify({ p_endpoint: endpoint }),
    keepalive: true,
    signal: timeoutSignal(6000),
  }).catch(() => undefined);
}

async function upsertPushRecord(
  env: { url: string; anonKey: string },
  record: PushSubscriptionRecord,
): Promise<boolean> {
  const body = JSON.stringify({
    p_endpoint: record.endpoint,
    p_p256dh: record.p256dh,
    p_auth: record.auth,
    p_prefs: record.prefs,
    p_cat_snapshot: record.cat_snapshot,
    p_alerted: record.alerted,
    p_woke_up_alerted: record.woke_up_alerted,
    p_app_url: record.app_url,
    p_icon_url: record.icon_url,
    p_badge_url: record.badge_url,
  });

  const res = await fetch(`${env.url}/rest/v1/rpc/upsert_push_subscription`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.anonKey,
      Authorization: `Bearer ${env.anonKey}`,
    },
    body,
    keepalive: body.length < 32_768,
    signal: timeoutSignal(8000),
  });
  return res.ok;
}

let syncTimer: number | null = null;
let retryTimer: number | null = null;
let pendingPayload: PushSyncPayload | null = null;
let lastKnownPayload: PushSyncPayload | null = null;
let hasUnsyncedSnapshot = false;
let flushListenersAttached = false;
let gestureRecoveryAttached = false;

function scheduleRetry(): void {
  if (typeof window === 'undefined' || retryTimer !== null) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    if (hasUnsyncedSnapshot && lastKnownPayload?.prefs.enabled) {
      void syncPushSnapshot(lastKnownPayload);
    }
  }, 5000);
}

/**
 * On iOS Safari Home Screen PWAs, PushManager.subscribe() throws NotAllowedError if called
 * inside a timer when an older subscription expired. Arming a one-shot tap listener calls
 * subscribe() synchronously inside the user's next tap anywhere in the app.
 */
function armGestureResubscribe(): void {
  if (gestureRecoveryAttached || typeof window === 'undefined') return;
  const env = getPushEnv();
  if (!env) return;
  warmPushRegistration();
  gestureRecoveryAttached = true;

  const onUserGesture = () => {
    const payload = lastKnownPayload;
    if (!payload?.prefs.enabled) {
      cleanup();
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      cleanup();
      return;
    }
    const reg = cachedSwReg;
    if (!reg) {
      // SW still booting; keep listener armed for the next tap.
      warmPushRegistration();
      return;
    }

    cleanup();
    try {
      const applicationServerKey = urlBase64ToUint8Array(env.vapidPublicKey);
      // Call subscribe() synchronously inside the user gesture before any await!
      const subPromise = reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      void subPromise
        .then(async (sub) => {
          const keys = extractSubscriptionKeys(sub);
          if (!sub.endpoint || !keys) return;
          const prevEndpoint = getSavedPushEndpoint();
          if (prevEndpoint && prevEndpoint !== sub.endpoint) {
            deleteRemoteEndpoint(env, prevEndpoint);
          }
          saveSubCache({ endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth });
          const latest = lastKnownPayload ?? payload;
          const record = buildPushRecord(sub.endpoint, keys.p256dh, keys.auth, latest);
          const ok = await upsertPushRecord(env, record);
          hasUnsyncedSnapshot = !ok;
          if (!ok) scheduleRetry();
        })
        .catch(() => undefined);
    } catch {
      // ignore
    }
  };

  const cleanup = () => {
    gestureRecoveryAttached = false;
    window.removeEventListener('click', onUserGesture, true);
    window.removeEventListener('touchend', onUserGesture, true);
  };

  window.addEventListener('click', onUserGesture, { capture: true });
  window.addEventListener('touchend', onUserGesture, { capture: true });
}

export async function subscribeAndSyncPush(
  payload: PushSyncPayload,
): Promise<{ ok: boolean; reason?: string }> {
  lastKnownPayload = payload;
  if (!isPushSupported()) {
    if (isIosDevice() && !isStandalonePwa()) {
      return { ok: false, reason: 'ios_install_required' };
    }
    return { ok: false, reason: 'unsupported' };
  }
  const env = getPushEnv();
  if (!env) return { ok: false, reason: 'unconfigured' };

  try {
    const reg = await getReadyServiceWorker();
    if (!reg) {
      hasUnsyncedSnapshot = true;
      scheduleRetry();
      return { ok: false, reason: 'sw_timeout' };
    }

    const applicationServerKey = urlBase64ToUint8Array(env.vapidPublicKey);
    let sub = await reg.pushManager.getSubscription();

    // If an older subscription used a different VAPID key, replace it cleanly.
    if (sub && !hasMatchingServerKey(sub, applicationServerKey)) {
      const oldEndpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => undefined);
      saveSubCache(null);
      if (oldEndpoint) deleteRemoteEndpoint(env, oldEndpoint);
      sub = null;
    }

    if (!sub) {
      saveSubCache(null);
      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        return { ok: false, reason: 'permission_denied' };
      }
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      } catch {
        const stale = await reg.pushManager.getSubscription();
        if (stale) await stale.unsubscribe().catch(() => undefined);
        try {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          });
        } catch {
          hasUnsyncedSnapshot = true;
          armGestureResubscribe();
          return { ok: false, reason: 'subscribe_failed' };
        }
      }
    }

    const endpoint = sub.endpoint;
    const keys = extractSubscriptionKeys(sub);
    if (!endpoint || !keys) {
      return { ok: false, reason: 'invalid_subscription' };
    }

    const prevEndpoint = getSavedPushEndpoint();
    if (prevEndpoint && prevEndpoint !== endpoint) {
      deleteRemoteEndpoint(env, prevEndpoint);
    }
    saveSubCache({ endpoint, p256dh: keys.p256dh, auth: keys.auth });

    const record = buildPushRecord(endpoint, keys.p256dh, keys.auth, payload);
    const saved = await upsertPushRecord(env, record);
    if (!saved) {
      hasUnsyncedSnapshot = true;
      scheduleRetry();
      return { ok: false, reason: 'server_error' };
    }

    hasUnsyncedSnapshot = false;
    return { ok: true };
  } catch {
    hasUnsyncedSnapshot = true;
    scheduleRetry();
    return { ok: false, reason: 'subscribe_failed' };
  }
}

export async function syncPushSnapshot(payload: PushSyncPayload): Promise<void> {
  if (!payload.prefs.enabled || !isPushSupported()) return;
  await subscribeAndSyncPush(payload);
}

export function flushPendingPushSync(): void {
  if (typeof window !== 'undefined' && syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  const payload = pendingPayload ?? (hasUnsyncedSnapshot ? lastKnownPayload : null);
  pendingPayload = null;
  if (!payload || !payload.prefs.enabled) return;

  // Dispatch keepalive fetch synchronously before mobile OS suspends the page!
  const env = getPushEnv();
  const cached = loadSubCache();
  if (env && cached) {
    const record = buildPushRecord(cached.endpoint, cached.p256dh, cached.auth, payload);
    void upsertPushRecord(env, record)
      .then((ok) => {
        hasUnsyncedSnapshot = !ok;
      })
      .catch(() => {
        hasUnsyncedSnapshot = true;
      });
    return;
  }

  void syncPushSnapshot(payload);
}

function ensureFlushListeners(): void {
  if (flushListenersAttached || typeof window === 'undefined' || typeof document === 'undefined') return;
  flushListenersAttached = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingPushSync();
    }
  });
  window.addEventListener('pagehide', () => {
    flushPendingPushSync();
  });
  window.addEventListener('online', () => {
    if (hasUnsyncedSnapshot && lastKnownPayload?.prefs.enabled) {
      void syncPushSnapshot(lastKnownPayload);
    }
  });
}

/** Debounces snapshot uploads while batching rapid taps, and flushes synchronously if backgrounded. */
export function schedulePushSync(payload: PushSyncPayload, delayMs = 400): void {
  if (typeof window === 'undefined') return;
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (!payload.prefs.enabled) {
    pendingPayload = null;
    lastKnownPayload = null;
    hasUnsyncedSnapshot = false;
    return;
  }
  warmPushRegistration();
  ensureFlushListeners();
  pendingPayload = payload;
  lastKnownPayload = payload;
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    pendingPayload = null;
    void syncPushSnapshot(payload);
  }, delayMs);
}

export async function unsubscribePush(): Promise<void> {
  pendingPayload = null;
  lastKnownPayload = null;
  hasUnsyncedSnapshot = false;
  if (typeof window !== 'undefined') {
    if (syncTimer !== null) {
      window.clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  const env = getPushEnv();
  let endpoint = getSavedPushEndpoint();

  try {
    if (isPushSupported()) {
      const reg = await getReadyServiceWorker(4000);
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        endpoint = sub.endpoint;
        await sub.unsubscribe();
      }
    }
  } catch {
    // ignore unsubscribe errors
  }

  saveSubCache(null);

  if (env && endpoint) {
    deleteRemoteEndpoint(env, endpoint);
  }
}
