import { describe, expect, it, vi } from 'vitest';
import { createDefaultCatState } from './decayEngine';
import { DEFAULT_NOTIFICATION_PREFS, loadNotificationPrefs, saveNotificationPrefs } from './notifications';
import { buildPushRecord, bytesToBase64Url, normalizePushKey, urlBase64ToUint8Array } from './pushSync';

describe('urlBase64ToUint8Array & push key helpers', () => {
  it('decodes URL-safe base64 strings into raw bytes', () => {
    // "Hello" in base64url is "SGVsbG8"
    const bytes = urlBase64ToUint8Array('SGVsbG8');
    expect(Array.from(bytes)).toEqual([72, 101, 108, 108, 111]);
    expect(bytesToBase64Url(bytes)).toBe('SGVsbG8');
  });

  it('handles - and _ URL-safe characters and normalizes standard base64 keys', () => {
    const bytes = urlBase64ToUint8Array('_-8');
    expect(Array.from(bytes)).toEqual([255, 239]);
    expect(normalizePushKey(' ab+cd/ef== ')).toBe('ab-cd_ef');
  });
});

describe('buildPushRecord', () => {
  it('reconciles stale alerted levels against live stats and arms wake_up_alerted cleanly', () => {
    const nowIso = '2026-11-14T09:00:00.000Z';
    const state = {
      ...createDefaultCatState(Date.parse(nowIso)),
      hunger: 80, // healthy (>= 25) -> stale 'critical' must reset to 'none'
      hydration: 18, // low (6..24) -> stale 'critical' must downgrade to 'low', 'low' stays 'low'
      happiness: 15, // low (6..24) -> 'critical' downgrades to 'low'
      energy: 40,
      hygiene: 90,
      is_sleeping: true,
    };
    const record = buildPushRecord(
      'https://push.example/sub/123',
      'p256dh+key/with=pad==',
      'auth+key/1==',
      {
        state,
        prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: true },
        alerted: {
          hunger: 'critical',
          hydration: 'low',
          happiness: 'critical',
          energy: 'low',
          hygiene: 'none',
        },
        wokeUpAlerted: true,
      },
      nowIso,
    );

    expect(record.endpoint).toBe('https://push.example/sub/123');
    expect(record.p256dh).toBe('p256dh-key_with=pad');
    expect(record.auth).toBe('auth-key_1');
    expect(record.prefs.enabled).toBe(true);
    expect(record.cat_snapshot.name).toBe('Oli');
    expect(record.alerted.hunger).toBe('none');
    expect(record.alerted.hydration).toBe('low');
    expect(record.alerted.happiness).toBe('low');
    expect(record.alerted.energy).toBe('none');
    expect(record.woke_up_alerted).toBe(false);
    expect(record.updated_at).toBe(nowIso);
  });
});

describe('evaluateStatThresholds critical re-arming', () => {
  it('downgrades critical -> low when a stat recovers to 6..24 so dropping <= 5 again re-alerts', async () => {
    const { evaluateStatThresholds } = await import('./notifications');
    const baseStats = { hunger: 3, hydration: 80, happiness: 80, energy: 80, hygiene: 80 };
    const first = evaluateStatThresholds(baseStats, {
      hunger: 'low',
      hydration: 'none',
      happiness: 'none',
      energy: 'none',
      hygiene: 'none',
    });
    expect(first.nextAlerted.hunger).toBe('critical');
    expect(first.alerts).toHaveLength(1);
    expect(first.alerts[0].level).toBe('critical');

    // Small snack lifts hunger to 15 (still < 25, > 5): downgrades to 'low' with no duplicate low alert
    const snacked = evaluateStatThresholds({ ...baseStats, hunger: 15 }, first.nextAlerted);
    expect(snacked.nextAlerted.hunger).toBe('low');
    expect(snacked.alerts).toHaveLength(0);

    // Hunger decays back to 4 (<= 5): critical alert fires again!
    const criticalAgain = evaluateStatThresholds({ ...baseStats, hunger: 4 }, snacked.nextAlerted);
    expect(criticalAgain.nextAlerted.hunger).toBe('critical');
    expect(criticalAgain.alerts).toHaveLength(1);
    expect(criticalAgain.alerts[0].level).toBe('critical');
  });
});

describe('loadNotificationPrefs auto-recovery', () => {
  it('auto-restores enabled: true when browser permission is granted and storage was cleared, while respecting explicit mute', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
    };

    const prevWin = (globalThis as { window?: unknown }).window;
    const prevNotif = (globalThis as { Notification?: unknown }).Notification;
    try {
      Object.defineProperty(globalThis, 'window', {
        value: { localStorage: mockStorage, Notification: { permission: 'granted' } },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'Notification', {
        value: { permission: 'granted' },
        configurable: true,
        writable: true,
      });

      // Cleared storage + granted browser permission -> automatically enabled & persisted
      const recovered = loadNotificationPrefs();
      expect(recovered.enabled).toBe(true);
      expect(store.get('ravioli:v1:notifications_enabled')).toBe('true');

      // Explicit mute in app -> stays muted even though browser permission is still granted
      saveNotificationPrefs({ ...recovered, enabled: false });
      expect(loadNotificationPrefs().enabled).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'window', { value: prevWin, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'Notification', { value: prevNotif, configurable: true, writable: true });
    }
  });
});

describe('subscribeAndSyncPush concurrency safety', () => {
  it('shares a single in-flight subscribe() call and never unsubscribes a newly created FCM endpoint', async () => {
    const { __resetPushSyncForTests, subscribeAndSyncPush } = await import('./pushSync');
    __resetPushSyncForTests();

    const prevWin = (globalThis as { window?: unknown }).window;
    const prevNav = (globalThis as { navigator?: unknown }).navigator;
    const prevNotif = (globalThis as { Notification?: unknown }).Notification;
    const prevFetch = globalThis.fetch;

    const store = new Map<string, string>([
      ['ravioli:v1:push_endpoint', 'https://fcm.googleapis.com/fcm/send/old-rotated-token'],
    ]);
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
    };

    const vapidKey = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
    let subscribeCalls = 0;
    let unsubscribeCalls = 0;
    let activeSub: unknown = null;
    const fetchUrls: string[] = [];

    const mockReg = {
      active: {},
      pushManager: {
        getSubscription: async () => activeSub,
        subscribe: async (opts: { applicationServerKey: Uint8Array }) => {
          subscribeCalls += 1;
          if (subscribeCalls > 1) {
            throw new Error('AbortError: concurrent subscribe in progress');
          }
          await new Promise((r) => setTimeout(r, 40));
          const created = {
            endpoint: 'https://fcm.googleapis.com/fcm/send/fresh-android-token',
            options: { applicationServerKey: opts.applicationServerKey.buffer },
            toJSON: () => ({
              endpoint: 'https://fcm.googleapis.com/fcm/send/fresh-android-token',
              keys: {
                p256dh: vapidKey,
                auth: 'BTBZMqHH6r4Tts7J_aSIgg',
              },
            }),
            unsubscribe: async () => {
              unsubscribeCalls += 1;
              activeSub = null;
              return true;
            },
          };
          activeSub = created;
          return created;
        },
      },
    };

    try {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
      vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test-key');
      vi.stubEnv('VITE_VAPID_PUBLIC_KEY', vapidKey);

      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage: mockStorage,
          location: { origin: 'https://nikwakwa.github.io', href: 'https://nikwakwa.github.io/Ravioli/' },
          PushManager: function PushManager() {},
          Notification: { permission: 'granted' },
          setTimeout,
          clearTimeout,
          addEventListener: () => {},
          removeEventListener: () => {},
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          userAgent: 'Mozilla/5.0 (Linux; Android 14)',
          serviceWorker: { ready: Promise.resolve(mockReg) },
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'Notification', {
        value: { permission: 'granted' },
        configurable: true,
        writable: true,
      });
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        fetchUrls.push(String(input));
        return new Response(null, { status: 204 });
      }) as typeof fetch;

      const payload = {
        state: createDefaultCatState(),
        prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: true },
        alerted: {
          hunger: 'none' as const,
          hydration: 'none' as const,
          happiness: 'none' as const,
          energy: 'none' as const,
          hygiene: 'none' as const,
        },
        wokeUpAlerted: true,
      };

      // Fire two overlapping subscribeAndSyncPush calls simultaneously (Enable + background sync)
      const [r1, r2] = await Promise.all([subscribeAndSyncPush(payload), subscribeAndSyncPush(payload)]);

      expect(r1.ok).toBe(true);
      expect(r2.ok).toBe(true);
      expect(subscribeCalls).toBe(1);
      expect(unsubscribeCalls).toBe(0);
      expect(store.get('ravioli:v1:push_endpoint')).toBe(
        'https://fcm.googleapis.com/fcm/send/fresh-android-token',
      );
      // Old rotated endpoint was deleted once, and fresh endpoint was upserted
      expect(fetchUrls.some((u) => u.endsWith('/rpc/delete_push_subscription'))).toBe(true);
      expect(fetchUrls.some((u) => u.endsWith('/rpc/upsert_push_subscription'))).toBe(true);
    } finally {
      __resetPushSyncForTests();
      vi.unstubAllEnvs();
      globalThis.fetch = prevFetch;
      Object.defineProperty(globalThis, 'window', { value: prevWin, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'Notification', { value: prevNotif, configurable: true, writable: true });
    }
  });

  it('rotates cached pre-gen-2 Android push tokens once, reuses gen-2 tokens, and supports forceResubscribe', async () => {
    const { __resetPushSyncForTests, getPushStatus, subscribeAndSyncPush, urlBase64ToUint8Array: decodeKey } =
      await import('./pushSync');
    __resetPushSyncForTests();

    const prevWin = (globalThis as { window?: unknown }).window;
    const prevNav = (globalThis as { navigator?: unknown }).navigator;
    const prevNotif = (globalThis as { Notification?: unknown }).Notification;
    const prevFetch = globalThis.fetch;

    const vapidKey = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
    const expectedKeyBuf = decodeKey(vapidKey).buffer;
    const store = new Map<string, string>([
      ['ravioli:v1:push_endpoint', 'https://fcm.googleapis.com/fcm/send/dead-v171-token'],
    ]);
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
    };

    let subSeq = 0;
    let unsubscribeCalls = 0;
    let activeSub: {
      endpoint: string;
      options: { applicationServerKey: ArrayBufferLike };
      toJSON: () => { endpoint: string; keys: { p256dh: string; auth: string } };
      unsubscribe: () => Promise<boolean>;
    } | null = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/dead-v171-token',
      options: { applicationServerKey: expectedKeyBuf },
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/fcm/send/dead-v171-token',
        keys: { p256dh: vapidKey, auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
      }),
      unsubscribe: async () => {
        unsubscribeCalls += 1;
        activeSub = null;
        return true;
      },
    };

    const mockReg = {
      active: { postMessage: vi.fn() },
      pushManager: {
        getSubscription: async () => activeSub,
        subscribe: async (opts: { applicationServerKey: Uint8Array }) => {
          subSeq += 1;
          const endpoint = `https://fcm.googleapis.com/fcm/send/pixel10-fresh-${subSeq}`;
          const created = {
            endpoint,
            options: { applicationServerKey: opts.applicationServerKey.buffer },
            toJSON: () => ({
              endpoint,
              keys: { p256dh: vapidKey, auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
            }),
            unsubscribe: async () => {
              unsubscribeCalls += 1;
              activeSub = null;
              return true;
            },
          };
          activeSub = created;
          return created;
        },
      },
    };

    try {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
      vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test-key');
      vi.stubEnv('VITE_VAPID_PUBLIC_KEY', vapidKey);

      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage: mockStorage,
          location: { origin: 'https://nikwakwa.github.io', href: 'https://nikwakwa.github.io/Ravioli/' },
          PushManager: function PushManager() {},
          Notification: { permission: 'granted' },
          setTimeout,
          clearTimeout,
          addEventListener: () => {},
          removeEventListener: () => {},
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10)',
          serviceWorker: { ready: Promise.resolve(mockReg) },
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'Notification', {
        value: { permission: 'granted' },
        configurable: true,
        writable: true,
      });
      globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;

      const payload = {
        state: createDefaultCatState(),
        prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: true },
        alerted: {
          hunger: 'none' as const,
          hydration: 'none' as const,
          happiness: 'none' as const,
          energy: 'none' as const,
          hygiene: 'none' as const,
        },
        wokeUpAlerted: true,
      };

      // 1) First sync on Pixel 10 rotates out the dead pre-gen-2 token once
      const first = await subscribeAndSyncPush(payload);
      expect(first.ok).toBe(true);
      expect(unsubscribeCalls).toBe(1);
      expect(subSeq).toBe(1);
      expect(store.get('ravioli:v1:push_sub_gen')).toBe('2');
      expect(store.get('ravioli:v1:push_endpoint')).toBe('https://fcm.googleapis.com/fcm/send/pixel10-fresh-1');
      expect(getPushStatus().state).toBe('connected');

      // 2) Subsequent sync reuses pixel10-fresh-1 without unsubscribing
      const second = await subscribeAndSyncPush(payload);
      expect(second.ok).toBe(true);
      expect(unsubscribeCalls).toBe(1);
      expect(subSeq).toBe(1);

      // 3) Explicit Test button (forceResubscribe: true) forces a clean fresh token
      const forced = await subscribeAndSyncPush(payload, { forceResubscribe: true });
      expect(forced.ok).toBe(true);
      expect(unsubscribeCalls).toBe(2);
      expect(subSeq).toBe(2);
      expect(store.get('ravioli:v1:push_endpoint')).toBe('https://fcm.googleapis.com/fcm/send/pixel10-fresh-2');
    } finally {
      __resetPushSyncForTests();
      vi.unstubAllEnvs();
      globalThis.fetch = prevFetch;
      Object.defineProperty(globalThis, 'window', { value: prevWin, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'Notification', { value: prevNotif, configurable: true, writable: true });
    }
  });
});
