import { describe, expect, it } from 'vitest';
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
