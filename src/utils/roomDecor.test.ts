import { describe, expect, it } from 'vitest';
import {
  canAffordDecor,
  canPreviewDecor,
  DECOR_ITEMS,
  decorById,
  getActiveRoomDecor,
  getRoomDecorWithPreview,
  hasAffordableDecor,
  isDecorInSeason,
  resolveDecorPreviewScene,
  sanitizeRoomDecor,
  toggleInRoomDecor,
  withDecorPurchase,
  type RoomDecorState,
} from './roomDecor';

const terracotta = decorById('rug_terracotta')!;
const sage = decorById('rug_sage')!;
const pumpkins = decorById('decor_pumpkins')!;
const springVase = decorById('decor_spring_vase')!;
const xmasTree = decorById('decor_xmas_tree')!;
const lavender = decorById('balcony_lavender')!;
const empty: RoomDecorState = { equipped: {}, owned: [] };

const HALLOWEEN_DATE = new Date(2026, 9, 28, 12); // Oct 28
const SPRING_DATE = new Date(2026, 3, 12, 12); // Apr 12
const XMAS_DATE = new Date(2026, 11, 4, 12); // Dec 4
const SUMMER_DATE = new Date(2026, 6, 15, 12); // Jul 15

describe('roomDecor catalog & shop', () => {
  it('defines positive prices and includes living room, seasonal, and balcony items', () => {
    expect(DECOR_ITEMS.length).toBeGreaterThanOrEqual(9);
    for (const item of DECOR_ITEMS) {
      expect(item.price).toBeGreaterThan(0);
    }
    expect(DECOR_ITEMS.some((d) => d.group === 'living_room')).toBe(true);
    expect(DECOR_ITEMS.some((d) => d.group === 'seasonal')).toBe(true);
    expect(DECOR_ITEMS.some((d) => d.group === 'balcony')).toBe(true);
  });

  it('gates seasonal items strictly to Halloween, Spring, and Christmas windows', () => {
    // Non-seasonal items are always in season
    expect(isDecorInSeason(terracotta, SUMMER_DATE)).toBe(true);
    expect(isDecorInSeason(lavender, XMAS_DATE)).toBe(true);

    // Pumpkins: only around Halloween (Oct 15 – Nov 2)
    expect(isDecorInSeason(pumpkins, HALLOWEEN_DATE)).toBe(true);
    expect(isDecorInSeason(pumpkins, new Date(2026, 10, 1, 12))).toBe(true);
    expect(isDecorInSeason(pumpkins, new Date(2026, 9, 5, 12))).toBe(false);
    expect(isDecorInSeason(pumpkins, XMAS_DATE)).toBe(false);

    // Spring Tulip Vase: only in Spring (Mar – May)
    expect(isDecorInSeason(springVase, SPRING_DATE)).toBe(true);
    expect(isDecorInSeason(springVase, SUMMER_DATE)).toBe(false);
    expect(isDecorInSeason(springVase, XMAS_DATE)).toBe(false);

    // Mini Christmas Tree: only around Christmas (Dec 1 – Jan 6)
    expect(isDecorInSeason(xmasTree, XMAS_DATE)).toBe(true);
    expect(isDecorInSeason(xmasTree, new Date(2027, 0, 5, 12))).toBe(true);
    expect(isDecorInSeason(xmasTree, new Date(2027, 0, 10, 12))).toBe(false);
    expect(isDecorInSeason(xmasTree, HALLOWEEN_DATE)).toBe(false);
  });

  it('checks affordability and ignores out-of-season items for the shop dot', () => {
    expect(canAffordDecor(terracotta, terracotta.price - 1)).toBe(false);
    expect(canAffordDecor(terracotta, terracotta.price)).toBe(true);
    expect(hasAffordableDecor(empty, 0, SUMMER_DATE)).toBe(false);
    expect(hasAffordableDecor(empty, terracotta.price, SUMMER_DATE)).toBe(true);

    // If all non-seasonal items are already owned, out-of-season seasonal items do not trigger the dot
    const ownAllEveryday: RoomDecorState = {
      owned: DECOR_ITEMS.filter((d) => !d.seasonalWindow).map((d) => d.id),
      equipped: {},
    };
    expect(hasAffordableDecor(ownAllEveryday, 20, SUMMER_DATE)).toBe(false);
    expect(hasAffordableDecor(ownAllEveryday, xmasTree.price, XMAS_DATE)).toBe(true);
  });

  it('allows buying and equipping seasonal items only during their season and packs them away afterwards', () => {
    // Out-of-season purchase is ignored
    expect(withDecorPurchase(empty, pumpkins, XMAS_DATE)).toBe(empty);

    // In-season purchase adds and equips it
    const afterBuy = withDecorPurchase(empty, pumpkins, HALLOWEEN_DATE);
    expect(afterBuy).toEqual({ owned: ['decor_pumpkins'], equipped: { seasonal_decor: 'decor_pumpkins' } });
    expect(withDecorPurchase(afterBuy, pumpkins, HALLOWEEN_DATE)).toBe(afterBuy);

    // Buying Christmas tree in December replaces equipped slot while keeping pumpkins owned
    const afterTree = withDecorPurchase(afterBuy, xmasTree, XMAS_DATE);
    expect(afterTree).toEqual({
      owned: ['decor_pumpkins', 'decor_xmas_tree'],
      equipped: { seasonal_decor: 'decor_xmas_tree' },
    });

    // Active room decor hides the Christmas tree once Christmas season ends, while keeping everyday items
    const withRug = { rug: 'rug_terracotta' as const, seasonal_decor: 'decor_xmas_tree' as const };
    expect(getActiveRoomDecor(withRug, XMAS_DATE)).toEqual(withRug);
    expect(getActiveRoomDecor(withRug, SPRING_DATE)).toEqual({ rug: 'rug_terracotta' });
  });

  it('equips one item per slot and returns to default when toggled off', () => {
    let eq = toggleInRoomDecor({}, terracotta, SUMMER_DATE);
    expect(eq).toEqual({ rug: 'rug_terracotta' });
    eq = toggleInRoomDecor(eq, lavender, SUMMER_DATE);
    expect(eq).toEqual({ rug: 'rug_terracotta', balcony_plants: 'balcony_lavender' });
    eq = toggleInRoomDecor(eq, sage, SUMMER_DATE);
    expect(eq).toEqual({ rug: 'rug_sage', balcony_plants: 'balcony_lavender' });
    eq = toggleInRoomDecor(eq, sage, SUMMER_DATE);
    expect(eq).toEqual({ balcony_plants: 'balcony_lavender' });

    // Out-of-season seasonal item cannot be toggled on
    expect(toggleInRoomDecor({}, pumpkins, XMAS_DATE)).toEqual({});
  });

  it('sanitizes invalid or unowned items from saved state', () => {
    expect(sanitizeRoomDecor(null)).toEqual(empty);
    expect(
      sanitizeRoomDecor({
        owned: ['fairy_lights', 'fake_item', 123],
        equipped: { window_lights: 'fairy_lights', rug: 'rug_terracotta' },
      }),
    ).toEqual({
      owned: ['fairy_lights'],
      equipped: { window_lights: 'fairy_lights' },
    });
  });

  it('previews only in-season, unowned decor that the player can afford right now', () => {
    const withLights: RoomDecorState = {
      owned: ['fairy_lights'],
      equipped: { window_lights: 'fairy_lights' },
    };

    // Affordable & in-season -> previews on top of equipped decor and picks matching scene
    expect(canPreviewDecor(withLights, terracotta, terracotta.price, XMAS_DATE)).toBe(true);
    expect(getRoomDecorWithPreview(withLights, 'rug_terracotta', terracotta.price, XMAS_DATE)).toEqual({
      window_lights: 'fairy_lights',
      rug: 'rug_terracotta',
    });
    expect(resolveDecorPreviewScene(terracotta)).toBe('living_room');
    expect(resolveDecorPreviewScene(lavender)).toBe('balcony');
    expect(resolveDecorPreviewScene(xmasTree)).toBe('living_room');

    // Too expensive (locked) -> cannot preview
    expect(canPreviewDecor(withLights, sage, sage.price - 1, XMAS_DATE)).toBe(false);
    expect(getRoomDecorWithPreview(withLights, 'rug_sage', sage.price - 1, XMAS_DATE)).toEqual({
      window_lights: 'fairy_lights',
    });

    // Out-of-season (locked) -> cannot preview even with plenty of Churus
    expect(canPreviewDecor(withLights, pumpkins, 99, XMAS_DATE)).toBe(false);
    expect(getRoomDecorWithPreview(withLights, 'decor_pumpkins', 99, XMAS_DATE)).toEqual({
      window_lights: 'fairy_lights',
    });

    // Already owned -> not a shop preview
    expect(canPreviewDecor(withLights, decorById('fairy_lights')!, 99, XMAS_DATE)).toBe(false);
  });
});
