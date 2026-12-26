/**
 * Cozy Room Customization: personal decor swaps & seasonal room props bought with Churu tubes.
 * Saved on this device (`ravioli:v1:room_decor`) and automatically cleared on game reset.
 */

export type DecorId =
  | 'rug_terracotta'
  | 'rug_sage'
  | 'fairy_lights'
  | 'box_stickers'
  | 'decor_pumpkins'
  | 'decor_spring_vase'
  | 'decor_xmas_tree'
  | 'balcony_lavender'
  | 'balcony_cat_grass';

export type DecorSlot = 'rug' | 'window_lights' | 'box_stickers' | 'seasonal_decor' | 'balcony_plants';

export type DecorRoomGroup = 'living_room' | 'seasonal' | 'balcony';

export type SeasonalWindow = 'halloween' | 'spring' | 'christmas';

export interface DecorItem {
  id: DecorId;
  name: string;
  emoji: string;
  slot: DecorSlot;
  group: DecorRoomGroup;
  /** Short plain-language description shown on the shop card. */
  hint: string;
  /** Churu tubes it costs to buy. */
  price: number;
  /** Calendar window when this seasonal item can be bought and displayed. */
  seasonalWindow?: SeasonalWindow;
  /** Plain-language label shown when the item is out of season. */
  seasonalLabel?: string;
}

export const DECOR_ITEMS: DecorItem[] = [
  // Living Room swaps
  {
    id: 'rug_terracotta',
    name: 'Terracotta Rug',
    emoji: '🧶',
    slot: 'rug',
    group: 'living_room',
    hint: 'Warm sunset rug',
    price: 3,
  },
  {
    id: 'box_stickers',
    name: 'Silly Box Stickers',
    emoji: '📦',
    slot: 'box_stickers',
    group: 'living_room',
    hint: 'Fun decals on Oli’s box',
    price: 3,
  },
  {
    id: 'fairy_lights',
    name: 'Fairy String Lights',
    emoji: '✨',
    slot: 'window_lights',
    group: 'living_room',
    hint: 'Warm glow on windowsill',
    price: 4,
  },
  {
    id: 'rug_sage',
    name: 'Sage Plaid Rug',
    emoji: '🌿',
    slot: 'rug',
    group: 'living_room',
    hint: 'Cozy sage check rug',
    price: 5,
  },

  // Seasonal Decor (only available & displayed during each item's real season)
  {
    id: 'decor_pumpkins',
    name: 'Cozy Pumpkins',
    emoji: '🎃',
    slot: 'seasonal_decor',
    group: 'seasonal',
    hint: 'Halloween gourds',
    price: 4,
    seasonalWindow: 'halloween',
    seasonalLabel: 'Around Halloween',
  },
  {
    id: 'decor_spring_vase',
    name: 'Spring Tulip Vase',
    emoji: '🌷',
    slot: 'seasonal_decor',
    group: 'seasonal',
    hint: 'Fresh blooms on table',
    price: 5,
    seasonalWindow: 'spring',
    seasonalLabel: 'In spring',
  },
  {
    id: 'decor_xmas_tree',
    name: 'Mini Christmas Tree',
    emoji: '🎄',
    slot: 'seasonal_decor',
    group: 'seasonal',
    hint: 'Lit tree & cypress lights',
    price: 8,
    seasonalWindow: 'christmas',
    seasonalLabel: 'Around Christmas',
  },

  // Balcony Railing Plants
  {
    id: 'balcony_lavender',
    name: 'Lavender Pots',
    emoji: '🪻',
    slot: 'balcony_plants',
    group: 'balcony',
    hint: 'Purple blooms on rail',
    price: 5,
  },
  {
    id: 'balcony_cat_grass',
    name: 'Cat Grass Tray',
    emoji: '🌱',
    slot: 'balcony_plants',
    group: 'balcony',
    hint: 'Lush green tufts on rail',
    price: 6,
  },
];

export type EquippedDecor = Partial<Record<DecorSlot, DecorId>>;

export interface RoomDecorState {
  equipped: EquippedDecor;
  owned: DecorId[];
}

const LS_ROOM_DECOR = 'ravioli:v1:room_decor';
const EMPTY: RoomDecorState = { equipped: {}, owned: [] };

export function decorById(id: string): DecorItem | undefined {
  return DECOR_ITEMS.find((d) => d.id === id);
}

/**
 * True when a decor item can be bought and displayed on the given calendar date:
 * - Halloween pumpkins: Oct 15 – Nov 2
 * - Spring tulip vase: Mar 1 – May 31
 * - Mini Christmas tree: Dec 1 – Jan 6
 * - Everyday room & balcony swaps: year-round
 */
export function isDecorInSeason(item: DecorItem, date: Date = new Date()): boolean {
  if (!item.seasonalWindow) return true;
  const safe = Number.isFinite(date.getTime()) ? date : new Date();
  const m = safe.getMonth(); // 0 = Jan ... 11 = Dec
  const d = safe.getDate();
  switch (item.seasonalWindow) {
    case 'halloween':
      return (m === 9 && d >= 15) || (m === 10 && d <= 2);
    case 'spring':
      return m >= 2 && m <= 4;
    case 'christmas':
      return m === 11 || (m === 0 && d <= 6);
  }
}

/** Returns currently visible decor, packing away any seasonal item once its season ends. */
export function getActiveRoomDecor(equipped: EquippedDecor, date: Date = new Date()): EquippedDecor {
  const active: EquippedDecor = {};
  for (const [slot, id] of Object.entries(equipped) as Array<[DecorSlot, DecorId | undefined]>) {
    if (!id) continue;
    const item = decorById(id);
    if (item && isDecorInSeason(item, date)) {
      active[slot] = item.id;
    }
  }
  return active;
}

export function isDecorOwned(state: RoomDecorState, id: DecorId): boolean {
  return state.owned.includes(id);
}

export function canAffordDecor(item: DecorItem, churuStash: number): boolean {
  return churuStash >= item.price;
}

/** True when a decor item is in-season, unowned, and affordable to preview before buying. */
export function canPreviewDecor(
  state: RoomDecorState,
  item: DecorItem,
  churuStash: number,
  date: Date = new Date(),
): boolean {
  return isDecorInSeason(item, date) && !isDecorOwned(state, item.id) && canAffordDecor(item, churuStash);
}

/** Returns visible room decor with an optional buyable item overlaid for live room preview. */
export function getRoomDecorWithPreview(
  state: RoomDecorState,
  previewId: DecorId | null | undefined,
  churuStash: number,
  date: Date = new Date(),
): EquippedDecor {
  const active = getActiveRoomDecor(state.equipped, date);
  if (!previewId) return active;
  const item = decorById(previewId);
  if (!item || !canPreviewDecor(state, item, churuStash, date)) return active;
  return { ...active, [item.slot]: item.id };
}

/** Picks the scene where a previewed decor item is visible. */
export function resolveDecorPreviewScene(item: DecorItem): 'living_room' | 'balcony' {
  return item.group === 'balcony' ? 'balcony' : 'living_room';
}

export function hasAffordableDecor(
  state: RoomDecorState,
  churuStash: number,
  date: Date = new Date(),
): boolean {
  return DECOR_ITEMS.some((d) => canPreviewDecor(state, d, churuStash, date));
}

/** Equips an in-season decor item (replacing any item in the same slot) or unequips it if already active. */
export function toggleInRoomDecor(
  equipped: EquippedDecor,
  item: DecorItem,
  date: Date = new Date(),
): EquippedDecor {
  const next: EquippedDecor = { ...equipped };
  if (next[item.slot] === item.id) {
    delete next[item.slot];
  } else if (isDecorInSeason(item, date)) {
    next[item.slot] = item.id;
  }
  return next;
}

/** Marks an in-season item bought and immediately displays it in the apartment. */
export function withDecorPurchase(
  state: RoomDecorState,
  item: DecorItem,
  date: Date = new Date(),
): RoomDecorState {
  if (isDecorOwned(state, item.id) || !isDecorInSeason(item, date)) return state;
  return {
    owned: [...state.owned, item.id],
    equipped: { ...state.equipped, [item.slot]: item.id },
  };
}

/** Drops unknown or unowned entries from persisted room decor data. */
export function sanitizeRoomDecor(raw: unknown): RoomDecorState {
  if (!raw || typeof raw !== 'object') return EMPTY;
  const r = raw as { equipped?: unknown; owned?: unknown };

  const owned = new Set<DecorId>();
  if (Array.isArray(r.owned)) {
    for (const id of r.owned) {
      const item = typeof id === 'string' ? decorById(id) : undefined;
      if (item) owned.add(item.id);
    }
  }

  const equipped: EquippedDecor = {};
  if (r.equipped && typeof r.equipped === 'object') {
    for (const id of Object.values(r.equipped)) {
      const item = typeof id === 'string' ? decorById(id) : undefined;
      if (item && owned.has(item.id)) equipped[item.slot] = item.id;
    }
  }

  return { equipped, owned: DECOR_ITEMS.filter((d) => owned.has(d.id)).map((d) => d.id) };
}

function load(): RoomDecorState {
  try {
    if (typeof localStorage === 'undefined') return EMPTY;
    const raw = localStorage.getItem(LS_ROOM_DECOR);
    return raw ? sanitizeRoomDecor(JSON.parse(raw)) : EMPTY;
  } catch {
    return EMPTY;
  }
}

let state: RoomDecorState = load();
const listeners = new Set<() => void>();

function commit(next: RoomDecorState): void {
  state = next;
  try {
    localStorage.setItem(LS_ROOM_DECOR, JSON.stringify(next));
  } catch {
    /* no-op */
  }
  listeners.forEach((l) => l());
}

export function subscribeRoomDecor(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRoomDecor(): RoomDecorState {
  return state;
}

export function getEmptyRoomDecor(): RoomDecorState {
  return EMPTY;
}

export function toggleRoomDecor(id: DecorId, date: Date = new Date()): void {
  const item = decorById(id);
  if (!item || !isDecorOwned(state, id)) return;
  if (!isDecorInSeason(item, date) && state.equipped[item.slot] !== id) return;
  commit({ ...state, equipped: toggleInRoomDecor(state.equipped, item, date) });
}

export function addDecorPurchase(id: DecorId, date: Date = new Date()): void {
  const item = decorById(id);
  if (item && isDecorInSeason(item, date)) commit(withDecorPurchase(state, item, date));
}
