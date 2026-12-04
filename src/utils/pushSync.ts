import { useSyncExternalStore } from 'react';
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
const LS_PUSH_SUB_GEN = 'ravioli:v1:push_sub_gen';
/** Bumping this rotates out dead cached FCM tokens from pre-v1.7.2 races once automatically. */
const CURRENT_PUSH_SUB_GEN = '2';
const BG_STATE_CACHE = 'ravioli-bg-state-v1';
const BG_STATE_URL = '/__ravioli_oli_state__.json';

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

export interface PushConnectionStatus {
  state: 'idle' | 'syncing' | 'connected' | 'error';
  reason?: string;
  message?: string;
}

const SERVER_PUSH_STATUS: PushConnectionStatus = { state: 'idle' };
let currentPushStatus: PushConnectionStatus = SERVER_PUSH_STATUS;
const statusListeners = new Set<() => void>();

function setPushStatus(next: PushConnectionStatus): void {
  if (
    currentPushStatus.state === next.state &&
    currentPushStatus.reason === next.reason &&
    currentPushStatus.message === next.message
  ) {
    return;
  }
  currentPushStatus = next;
  for (const listener of statusListeners) listener();
}

export function describePushFailure(reason?: string): string {
  switch (reason) {
    case 'ios_install_required':
      return 'Add Ravioli to your Home Screen first.';
    case 'permission_denied':
      return 'Allow notifications in your phone and browser settings.';
    case 'sw_timeout':
      return 'Background worker is still starting — tap Send Test Notification.';
    case 'server_error':
      return 'Couldn’t reach the alert server — check your internet connection.';
    case 'unsupported':
      return 'This browser doesn’t support background push alerts.';
    default:
      return 'Browser blocked push setup (if using Brave, turn on Google services for push in Privacy settings).';
  }
}

export function getPushStatus(): PushConnectionStatus {
  return currentPushStatus;
}

function subscribePushStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function usePushStatus(): PushConnectionStatus {
  return useSyncExternalStore(subscribePushStatus, getPushStatus, () => SERVER_PUSH_STATUS);
}

interface VerifiedSubKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface EnsureSubResult {
  sub: PushSubscription | null;
  keys: VerifiedSubKeys | null;
  reason?: string;
}

let cachedSwReg: ServiceWorkerRegistration | null = null;
/** Populated ONLY after getSubscription()/subscribe() confirms the subscription is alive in this session. */
let sessionVerifiedSub: VerifiedSubKeys | null = null;
/** Single-flight mutex so overlapping sync calls never invoke pushManager.subscribe() concurrently. */
let inFlightEnsureSub: Promise<EnsureSubResult> | null = null;
let periodicSyncRegistered = false;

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

function getSavedSubGen(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(LS_PUSH_SUB_GEN);
  } catch {
    return null;
  }
}

function saveSubGen(gen: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (gen) window.localStorage.setItem(LS_PUSH_SUB_GEN, gen);
    else window.localStorage.removeItem(LS_PUSH_SUB_GEN);
  } catch {
    // ignore storage errors
  }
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

async function tryRegisterPeriodicSync(reg: ServiceWorkerRegistration): Promise<void> {
  if (periodicSyncRegistered) return;
  const periodic = (
    reg as ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
    }
  ).periodicSync;
  if (!periodic || typeof periodic.register !== 'function') return;
  try {
    await periodic.register('oli-care-check', { minInterval: 15 * 60 * 1000 });
    periodicSyncRegistered = true;
  } catch {
    // Periodic Background Sync requires PWA installation / browser engagement; safe to ignore.
  }
}

/** Mirrors Oli's snapshot into CacheStorage so the Service Worker can also check needs locally on Android. */
function mirrorSnapshotToSwCache(payload: PushSyncPayload | null): void {
  if (typeof caches === 'undefined') return;
  void (async () => {
    try {
      if (!payload || !payload.prefs.enabled) {
        await caches.delete(BG_STATE_CACHE);
        return;
      }
      const nowIso = new Date().toISOString();
      const live = computeLiveStats(payload.state);
      const reconciledAlerted =
        live.isPaused || live.isDeceased
          ? payload.alerted
          : reconcileAlertedWithStats(live, payload.alerted);
      const wokeUpAlerted = live.isSleeping
        ? false
        : Boolean(payload.wokeUpAlerted || !payload.state.is_sleeping);
      const { icon, badge } = getNotificationAssetUrls();
      const appUrl =
        typeof window !== 'undefined' && window.location
          ? new URL(import.meta.env.BASE_URL || '/', window.location.origin).href
          : './';

      const cache = await caches.open(BG_STATE_CACHE);
      await cache.put(
        BG_STATE_URL,
        new Response(
          JSON.stringify({
            prefs: payload.prefs,
            cat_snapshot: payload.state,
            alerted: reconciledAlerted,
            woke_up_alerted: wokeUpAlerted,
            icon_url: icon,
            badge_url: badge,
            app_url: appUrl,
            updated_at: nowIso,
          }),
          { headers: { 'Content-Type': 'application/json' } },
        ),
      );
    } catch {
      // ignore CacheStorage quota or private-mode errors
    }
  })();
}

/** Pre-resolves the Service Worker registration and verifies any live subscription in memory. */
export function warmPushRegistration(): void {
  if (!isPushSupported()) return;
  void (async () => {
    const reg = await getReadyServiceWorker();
    if (!reg) return;
    void tryRegisterPeriodicSync(reg);
    const env = getPushEnv();
    if (!env) return;
    try {
      if (getSavedSubGen() !== CURRENT_PUSH_SUB_GEN) {
        // Defer populating sessionVerifiedSub until subscribeAndSyncPush rotates to generation 2.
        sessionVerifiedSub = null;
        return;
      }
      const sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sessionVerifiedSub = null;
        return;
      }
      const expectedKey = urlBase64ToUint8Array(env.vapidPublicKey);
      if (!hasMatchingServerKey(sub, expectedKey)) {
        sessionVerifiedSub = null;
        return;
      }
      const keys = extractSubscriptionKeys(sub);
      if (sub.endpoint && keys) {
        sessionVerifiedSub = { endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth };
      }
    } catch {
      // ignore
    }
  })();
}

/** Asks the active Service Worker to fire a real background notification after `delayMs` (default 5s). */
export async function scheduleDelayedSwTest(delayMs = 5000): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const reg = await getReadyServiceWorker(4000);
    if (!reg?.active) return false;
    reg.active.postMessage({ type: 'OLI_DELAYED_TEST', delayMs });
    return true;
  } catch {
    return false;
  }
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

function saveVerifiedSub(sub: VerifiedSubKeys | null): void {
  sessionVerifiedSub = sub;
  try {
    if (typeof window === 'undefined') return;
    if (sub) {
      window.localStorage.setItem(LS_PUSH_ENDPOINT, sub.endpoint);
      saveSubGen(CURRENT_PUSH_SUB_GEN);
    } else {
      window.localStorage.removeItem(LS_PUSH_ENDPOINT);
    }
  } catch {
    // ignore storage errors
  }
}

export function getSavedPushEndpoint(): string | null {
  if (sessionVerifiedSub) return sessionVerifiedSub.endpoint;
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

function clearPendingSyncTimer(): void {
  if (typeof window !== 'undefined' && syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  pendingPayload = null;
}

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
    if (sessionVerifiedSub || inFlightEnsureSub) {
      cleanup();
      return;
    }
    const reg = cachedSwReg;
    if (!reg) {
      warmPushRegistration();
      return;
    }

    cleanup();
    try {
      const applicationServerKey = urlBase64ToUint8Array(env.vapidPublicKey);
      const prevEndpoint = getSavedPushEndpoint();
      // Call subscribe() synchronously inside the user gesture before any await!
      const subPromise = reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      const guarded: Promise<EnsureSubResult> = subPromise
        .then((sub): EnsureSubResult => {
          const keys = extractSubscriptionKeys(sub);
          if (!sub.endpoint || !keys) {
            return { sub: null, keys: null, reason: 'invalid_subscription' };
          }
          if (prevEndpoint && prevEndpoint !== sub.endpoint) {
            deleteRemoteEndpoint(env, prevEndpoint);
          }
          const verified: VerifiedSubKeys = {
            endpoint: sub.endpoint,
            p256dh: keys.p256dh,
            auth: keys.auth,
          };
          saveVerifiedSub(verified);
          return { sub, keys: verified };
        })
        .catch((): EnsureSubResult => ({ sub: null, keys: null, reason: 'subscribe_failed' }))
        .finally(() => {
          if (inFlightEnsureSub === guarded) inFlightEnsureSub = null;
        });
      inFlightEnsureSub = guarded;

      void guarded.then(async (res) => {
        if (!res.keys) return;
        const latest = lastKnownPayload ?? payload;
        const record = buildPushRecord(res.keys.endpoint, res.keys.p256dh, res.keys.auth, latest);
        const ok = await upsertPushRecord(env, record).catch(() => false);
        hasUnsyncedSnapshot = !ok;
        if (ok) setPushStatus({ state: 'connected' });
        else scheduleRetry();
      });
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

/**
 * Single-flight subscription resolver: guarantees two overlapping sync calls never
 * invoke `pushManager.subscribe()` simultaneously or unsubscribe a newly created endpoint.
 */
function ensureBrowserSubscription(
  reg: ServiceWorkerRegistration,
  env: { url: string; anonKey: string; vapidPublicKey: string },
  forceResubscribe = false,
): Promise<EnsureSubResult> {
  if (inFlightEnsureSub && !forceResubscribe) return inFlightEnsureSub;

  const run = async (): Promise<EnsureSubResult> => {
    if (inFlightEnsureSub) {
      await inFlightEnsureSub.catch(() => undefined);
    }
    const prevEndpoint = getSavedPushEndpoint();
    const applicationServerKey = urlBase64ToUint8Array(env.vapidPublicKey);
    let sub = await reg.pushManager.getSubscription();

    // Rotate once on Android (or whenever explicitly requested on Test/Reconnect) so any
    // dead 410 FCM token cached in Chrome from earlier versions is cleanly replaced.
    const needsGenUpgrade = getSavedSubGen() !== CURRENT_PUSH_SUB_GEN && !isIosDevice();

    if (
      sub &&
      (forceResubscribe || needsGenUpgrade || !hasMatchingServerKey(sub, applicationServerKey))
    ) {
      const oldEndpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => undefined);
      saveVerifiedSub(null);
      if (oldEndpoint) deleteRemoteEndpoint(env, oldEndpoint);
      sub = null;
    }

    if (!sub) {
      sessionVerifiedSub = null;
      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        return { sub: null, keys: null, reason: 'permission_denied' };
      }
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      } catch {
        // Check if a subscription now exists; if its VAPID key matches, reuse it (NEVER unsubscribe it!).
        const existing = await reg.pushManager.getSubscription().catch(() => null);
        if (existing && hasMatchingServerKey(existing, applicationServerKey)) {
          sub = existing;
        } else {
          if (existing) await existing.unsubscribe().catch(() => undefined);
          try {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey,
            });
          } catch {
            armGestureResubscribe();
            return { sub: null, keys: null, reason: 'subscribe_failed' };
          }
        }
      }
    }

    const endpoint = sub.endpoint;
    const keys = extractSubscriptionKeys(sub);
    if (!endpoint || !keys) {
      return { sub: null, keys: null, reason: 'invalid_subscription' };
    }

    if (prevEndpoint && prevEndpoint !== endpoint) {
      deleteRemoteEndpoint(env, prevEndpoint);
    }
    const verified: VerifiedSubKeys = { endpoint, p256dh: keys.p256dh, auth: keys.auth };
    saveVerifiedSub(verified);
    return { sub, keys: verified };
  };

  const task = run();
  inFlightEnsureSub = task.finally(() => {
    if (inFlightEnsureSub === task) inFlightEnsureSub = null;
  });
  return inFlightEnsureSub;
}

export async function subscribeAndSyncPush(
  payload: PushSyncPayload,
  options?: { forceResubscribe?: boolean },
): Promise<{ ok: boolean; reason?: string }> {
  // Cancel any queued debounce timer so it doesn't fire a duplicate sync right behind this one.
  clearPendingSyncTimer();
  lastKnownPayload = payload;
  mirrorSnapshotToSwCache(payload);

  if (!isPushSupported()) {
    const reason = isIosDevice() && !isStandalonePwa() ? 'ios_install_required' : 'unsupported';
    setPushStatus({ state: 'error', reason, message: describePushFailure(reason) });
    return { ok: false, reason };
  }
  const env = getPushEnv();
  if (!env) return { ok: false, reason: 'unconfigured' };

  if (currentPushStatus.state !== 'connected' || options?.forceResubscribe) {
    setPushStatus({ state: 'syncing' });
  }

  try {
    const reg = await getReadyServiceWorker();
    if (!reg) {
      hasUnsyncedSnapshot = true;
      setPushStatus({ state: 'error', reason: 'sw_timeout', message: describePushFailure('sw_timeout') });
      scheduleRetry();
      return { ok: false, reason: 'sw_timeout' };
    }

    void tryRegisterPeriodicSync(reg);

    const ensured = await ensureBrowserSubscription(reg, env, Boolean(options?.forceResubscribe));
    if (!ensured.keys) {
      const reason = ensured.reason ?? 'subscribe_failed';
      hasUnsyncedSnapshot = true;
      setPushStatus({ state: 'error', reason, message: describePushFailure(reason) });
      if (reason !== 'permission_denied') scheduleRetry();
      return { ok: false, reason };
    }

    // Always upload the freshest payload in case care actions occurred while subscribe() was resolving.
    const freshestPayload = lastKnownPayload ?? payload;
    const record = buildPushRecord(
      ensured.keys.endpoint,
      ensured.keys.p256dh,
      ensured.keys.auth,
      freshestPayload,
    );
    const saved = await upsertPushRecord(env, record);
    if (!saved) {
      hasUnsyncedSnapshot = true;
      setPushStatus({ state: 'error', reason: 'server_error', message: describePushFailure('server_error') });
      scheduleRetry();
      return { ok: false, reason: 'server_error' };
    }

    hasUnsyncedSnapshot = false;
    setPushStatus({ state: 'connected' });
    return { ok: true };
  } catch {
    hasUnsyncedSnapshot = true;
    setPushStatus({
      state: 'error',
      reason: 'subscribe_failed',
      message: describePushFailure('subscribe_failed'),
    });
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

  mirrorSnapshotToSwCache(payload);

  // Only fast-path synchronously when the subscription has already been verified live in this session!
  const env = getPushEnv();
  if (env && sessionVerifiedSub) {
    const record = buildPushRecord(
      sessionVerifiedSub.endpoint,
      sessionVerifiedSub.p256dh,
      sessionVerifiedSub.auth,
      payload,
    );
    void upsertPushRecord(env, record)
      .then((ok) => {
        hasUnsyncedSnapshot = !ok;
        if (ok) setPushStatus({ state: 'connected' });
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
export function schedulePushSync(payload: PushSyncPayload, delayMs = 600): void {
  if (typeof window === 'undefined') return;
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (!payload.prefs.enabled) {
    pendingPayload = null;
    lastKnownPayload = null;
    hasUnsyncedSnapshot = false;
    setPushStatus({ state: 'idle' });
    mirrorSnapshotToSwCache(null);
    return;
  }
  warmPushRegistration();
  ensureFlushListeners();
  pendingPayload = payload;
  lastKnownPayload = payload;
  mirrorSnapshotToSwCache(payload);
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    pendingPayload = null;
    void syncPushSnapshot(payload);
  }, delayMs);
}

export async function unsubscribePush(): Promise<void> {
  clearPendingSyncTimer();
  lastKnownPayload = null;
  hasUnsyncedSnapshot = false;
  setPushStatus({ state: 'idle' });
  mirrorSnapshotToSwCache(null);
  if (typeof window !== 'undefined' && retryTimer !== null) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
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

  saveVerifiedSub(null);
  saveSubGen(null);

  if (env && endpoint) {
    deleteRemoteEndpoint(env, endpoint);
  }
}

/** Test-only reset for module state between unit test cases. */
export function __resetPushSyncForTests(): void {
  clearPendingSyncTimer();
  if (typeof window !== 'undefined' && retryTimer !== null) {
    window.clearTimeout(retryTimer);
    retryTimer = null;
  }
  cachedSwReg = null;
  sessionVerifiedSub = null;
  inFlightEnsureSub = null;
  lastKnownPayload = null;
  hasUnsyncedSnapshot = false;
  periodicSyncRegistered = false;
  currentPushStatus = SERVER_PUSH_STATUS;
}
