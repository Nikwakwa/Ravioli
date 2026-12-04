// Web Push & Android Periodic Background Sync handlers imported by the Service Worker.
// Runs in the background even when the Ravioli app is closed.

const BG_STATE_CACHE = 'ravioli-bg-state-v1';
const BG_STATE_URL = '/__ravioli_oli_state__.json';
const STAT_KEYS = ['hunger', 'hydration', 'happiness', 'energy', 'hygiene'];
const STAT_LABELS = {
  hunger: 'Food',
  hydration: 'Water',
  happiness: 'Joy',
  energy: 'Energy',
  hygiene: 'Clean',
};
const STAGE_THRESHOLDS = { newborn: 0, kitten: 72, teen: 216, adult: 432 };
const STAGE_DECAY_RATES = {
  newborn: {
    awake: { hunger: -7.5, hydration: -7, happiness: -4, energy: -6.5, hygiene: -1.5 },
    sleeping: { hunger: -3, hydration: -7, happiness: -4, energy: 20, hygiene: -1 },
  },
  kitten: {
    awake: { hunger: -6.5, hydration: -8, happiness: -5.5, energy: -5, hygiene: -2 },
    sleeping: { hunger: -3, hydration: -8, happiness: -5, energy: 18, hygiene: -1 },
  },
  teen: {
    awake: { hunger: -6.5, hydration: -8, happiness: -5.5, energy: -4.5, hygiene: -2 },
    sleeping: { hunger: -3, hydration: -8, happiness: -5, energy: 16, hygiene: -1 },
  },
  adult: {
    awake: { hunger: -6, hydration: -8, happiness: -5, energy: -4, hygiene: -2 },
    sleeping: { hunger: -3, hydration: -8, happiness: -5, energy: 15, hygiene: -1 },
  },
};

function toSameOriginUrl(raw, fallback) {
  try {
    const resolved = new URL(typeof raw === 'string' && raw ? raw : fallback, self.registration.scope);
    if (resolved.origin === self.location.origin) {
      return resolved.href;
    }
  } catch {
    // fall through to safe fallback
  }
  return new URL(fallback, self.registration.scope).href;
}

function clampStat(v) {
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
}

function resolveStage(growthHours) {
  const n = typeof growthHours === 'string' ? Number(growthHours) : growthHours;
  const h = typeof n === 'number' && Number.isFinite(n) ? Math.min(432, Math.max(0, n)) : 432;
  if (h >= STAGE_THRESHOLDS.adult) return 'adult';
  if (h >= STAGE_THRESHOLDS.teen) return 'teen';
  if (h >= STAGE_THRESHOLDS.kitten) return 'kitten';
  return 'newborn';
}

function lowMessage(key, val, stage) {
  switch (key) {
    case 'hunger':
      return {
        title: '😿 Oli is getting hungry!',
        body:
          stage === 'newborn'
            ? `Food dropped below 25 (now ${val}). Time for warm Kitten Milk!`
            : `Food dropped below 25 (now ${val}). Time for wet food or a treat!`,
      };
    case 'hydration':
      return {
        title: '💧 Oli needs fresh water!',
        body: `Water dropped below 25 (now ${val}). Refresh his fountain!`,
      };
    case 'happiness':
      return {
        title: '🥺 Oli wants attention!',
        body:
          stage === 'newborn'
            ? `Joy dropped below 25 (now ${val}). Give baby Oli warm cuddles!`
            : `Joy dropped below 25 (now ${val}). Give him chin scratches or play!`,
      };
    case 'energy':
      return {
        title: '🥱 Oli is getting sleepy!',
        body: `Energy dropped below 25 (now ${val}). Tuck him into Nap Mode!`,
      };
    default:
      return {
        title: '🪮 Oli needs a brush!',
        body: `Cleanliness dropped below 25 (now ${val}). Brush his ginger coat!`,
      };
  }
}

function computeLiveSnapshot(base, nowMs) {
  const fromMs = Date.parse(base.last_updated_at);
  const hours = Number.isFinite(fromMs) && nowMs > fromMs ? Math.min((nowMs - fromMs) / 3600000, 2160) : 0;
  const stage = resolveStage(base.growth_hours);
  const rates = STAGE_DECAY_RATES[stage];
  const stats = {};
  for (const k of STAT_KEYS) stats[k] = clampStat(base[k]);

  let isSleeping = Boolean(base.is_sleeping);
  let wokeNaturally = false;

  const wakeIn = Math.max((100 - stats.energy) / rates.sleeping.energy, 0.25);
  const hoursHydration = stats.hydration / Math.abs(rates.awake.hydration);
  const napHours = isSleeping ? wakeIn : 0;
  const hungerAfterNap = Math.max(0, stats.hunger - napHours * Math.abs(rates.sleeping.hunger));
  const hoursHunger = napHours + hungerAfterNap / Math.abs(rates.awake.hunger);
  const isDeceased = hours >= Math.max(hoursHydration, hoursHunger) + 48;

  if (isDeceased) {
    for (const k of STAT_KEYS) stats[k] = 0;
    return { stats, isSleeping: false, wokeNaturally: false, isDeceased: true, stage };
  }

  if (isSleeping) {
    if (hours < wakeIn) {
      for (const k of STAT_KEYS) stats[k] = clampStat(stats[k] + rates.sleeping[k] * hours);
    } else {
      for (const k of STAT_KEYS) stats[k] = clampStat(stats[k] + rates.sleeping[k] * wakeIn);
      isSleeping = false;
      wokeNaturally = true;
      const rem = hours - wakeIn;
      for (const k of STAT_KEYS) stats[k] = clampStat(stats[k] + rates.awake[k] * rem);
    }
  } else {
    for (const k of STAT_KEYS) stats[k] = clampStat(stats[k] + rates.awake[k] * hours);
  }

  return { stats, isSleeping, wokeNaturally, isDeceased: false, stage };
}

async function displayAlert(payload) {
  const safeTag = payload.tag || 'oli-alert';
  try {
    await self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: safeTag,
      icon: payload.icon,
      badge: payload.badge,
      renotify: true,
      vibrate: [120, 60, 120],
      data: { url: payload.url },
    });
  } catch {
    await self.registration
      .showNotification(payload.title, {
        body: payload.body,
        tag: safeTag,
        data: { url: payload.url },
      })
      .catch(() => undefined);
  }
}

async function recordAlertedFromPush(tag, title) {
  if (typeof caches === 'undefined' || !tag) return;
  try {
    const cache = await caches.open(BG_STATE_CACHE);
    const res = await cache.match(BG_STATE_URL);
    if (!res) return;
    const saved = await res.json();
    if (!saved || typeof saved !== 'object') return;
    const alerted = { ...(saved.alerted || {}) };
    if (tag === 'oli-wake') {
      saved.woke_up_alerted = true;
    } else if (tag === 'oli-emergency') {
      alerted.deceased = true;
      alerted.hunger = 'critical';
      alerted.hydration = 'critical';
    } else if (tag.startsWith('oli-need-')) {
      const stat = tag.slice('oli-need-'.length);
      if (STAT_KEYS.includes(stat)) {
        const isCrit = typeof title === 'string' && title.toLowerCase().includes('critical');
        alerted[stat] = isCrit || alerted[stat] === 'critical' ? 'critical' : 'low';
      }
    }
    saved.alerted = alerted;
    await cache.put(
      BG_STATE_URL,
      new Response(JSON.stringify(saved), { headers: { 'Content-Type': 'application/json' } }),
    );
  } catch {
    // ignore cache update errors
  }
}

async function evaluateCachedStateAndNotify() {
  if (typeof caches === 'undefined') return;
  try {
    // Skip background notifications if the player currently has Ravioli open in the foreground.
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (clients.some((c) => c.visibilityState === 'visible')) return;

    const cache = await caches.open(BG_STATE_CACHE);
    const res = await cache.match(BG_STATE_URL);
    if (!res) return;
    const saved = await res.json();
    const prefs = saved && saved.prefs;
    const snapshot = saved && saved.cat_snapshot;
    if (
      !prefs ||
      !prefs.enabled ||
      !snapshot ||
      typeof snapshot.last_updated_at !== 'string' ||
      snapshot.paused_at ||
      snapshot.deceased_at
    ) {
      return;
    }

    const { stats, isSleeping, wokeNaturally, isDeceased, stage } = computeLiveSnapshot(snapshot, Date.now());
    const prevAlerted = saved.alerted || {};
    const nextAlerted = { ...prevAlerted };
    let nextWokeUp = Boolean(saved.woke_up_alerted);
    const pending = [];

    if (isDeceased) {
      if (!prevAlerted.deceased) {
        pending.push({
          title: '🚨 Oli needs you!',
          body: 'Oli was left alone too long. Open the app to revive him.',
          tag: 'oli-emergency',
        });
        nextAlerted.deceased = true;
        nextAlerted.hunger = 'critical';
        nextAlerted.hydration = 'critical';
      }
    } else {
      delete nextAlerted.deceased;
      const allowLow = prefs.lowNeed !== false;
      const allowCrit = prefs.critical !== false;
      const watchedStats = prefs.stats || {};

      for (const key of STAT_KEYS) {
        const val = Math.round(stats[key]);
        const prev = prevAlerted[key] || 'none';
        const watched = watchedStats[key] !== false;

        if (val >= 25) {
          nextAlerted[key] = 'none';
          continue;
        }
        if (val <= 5) {
          if (prev !== 'critical') {
            nextAlerted[key] = 'critical';
            if (watched && allowCrit) {
              const msg = lowMessage(key, val, stage);
              pending.push({
                title: `🚨 Oli’s ${STAT_LABELS[key]} is critical (${val})!`,
                body: msg.body,
                tag: `oli-need-${key}`,
              });
            }
          }
          continue;
        }
        if (prev === 'none') {
          nextAlerted[key] = 'low';
          if (watched && allowLow) {
            const msg = lowMessage(key, val, stage);
            pending.push({
              title: msg.title,
              body: msg.body,
              tag: `oli-need-${key}`,
            });
          }
        } else if (prev === 'critical') {
          nextAlerted[key] = 'low';
        }
      }

      if (snapshot.is_sleeping && !isSleeping && wokeNaturally && !nextWokeUp) {
        nextWokeUp = true;
        if (prefs.wakeUp !== false) {
          pending.push({
            title: '☀️ Oli woke up!',
            body: 'Oli woke up from his nap!',
            tag: 'oli-wake',
          });
        }
      }
    }

    const icon = toSameOriginUrl(saved.icon_url, './pwa-192x192.png');
    const badge = toSameOriginUrl(saved.badge_url, './badge-96x96.png');
    const url = toSameOriginUrl(saved.app_url, './');

    for (const item of pending) {
      await displayAlert({ ...item, icon, badge, url });
    }

    saved.alerted = nextAlerted;
    saved.woke_up_alerted = nextWokeUp;
    await cache.put(
      BG_STATE_URL,
      new Response(JSON.stringify(saved), { headers: { 'Content-Type': 'application/json' } }),
    );
  } catch {
    // ignore background evaluation errors
  }
}

self.addEventListener('push', (event) => {
  let payload = {
    title: '🐱 Oli needs you!',
    body: 'Open Ravioli to check on Oli.',
    tag: 'oli-alert',
    icon: toSameOriginUrl('./pwa-192x192.png', './pwa-192x192.png'),
    badge: toSameOriginUrl('./badge-96x96.png', './badge-96x96.png'),
    url: self.registration.scope,
  };

  if (event.data) {
    try {
      const data = event.data.json();
      if (data && typeof data === 'object') {
        payload = {
          ...payload,
          ...(typeof data.title === 'string' && data.title.trim() ? { title: data.title.slice(0, 120) } : {}),
          ...(typeof data.body === 'string' && data.body.trim() ? { body: data.body.slice(0, 240) } : {}),
          ...(typeof data.tag === 'string' && data.tag.trim() ? { tag: data.tag.trim().slice(0, 64) } : {}),
          icon: toSameOriginUrl(data.icon, './pwa-192x192.png'),
          badge: toSameOriginUrl(data.badge, './badge-96x96.png'),
          url: toSameOriginUrl(data.url, './'),
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text.slice(0, 240);
    }
  }

  event.waitUntil(
    Promise.all([
      displayAlert(payload),
      recordAlertedFromPush(payload.tag, payload.title),
    ]),
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'oli-care-check') {
    event.waitUntil(evaluateCachedStateAndNotify());
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'OLI_DELAYED_TEST') {
    const delay = Math.min(15000, Math.max(1000, Number(event.data.delayMs) || 5000));
    event.waitUntil(
      new Promise((resolve) => setTimeout(resolve, delay)).then(() =>
        displayAlert({
          title: '🐱 Closed-app test from Oli!',
          body: 'Background alerts are working on this phone!',
          tag: 'oli-closed-test',
          icon: toSameOriginUrl('./pwa-192x192.png', './pwa-192x192.png'),
          badge: toSameOriginUrl('./badge-96x96.png', './badge-96x96.png'),
          url: toSameOriginUrl('./', './'),
        }),
      ),
    );
  }
});

self.addEventListener('pushsubscriptionchange', (event) => {
  const options = event.oldSubscription && event.oldSubscription.options;
  if (event.newSubscription || !options || !self.registration || !self.registration.pushManager) {
    return;
  }
  event.waitUntil(
    self.registration.pushManager
      .subscribe({
        userVisibleOnly: true,
        applicationServerKey: options.applicationServerKey,
      })
      .catch(() => undefined),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = toSameOriginUrl(event.notification.data?.url, './');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
