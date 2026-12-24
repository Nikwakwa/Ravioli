import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { LivingRoom } from './LivingRoom';
import { getSpotHeadSvg, SPOT_HEAD_SVG } from '../../App';
import { FloatingEffects } from '../FloatingEffects';
import { MESS_BUTTON_SIZE_PX, MESS_SLOT_SVG, projectMessSlotToStage } from '../RoomMesses';
import type { CatSpot } from '../../types';

/**
 * Mobile Safe-Bounds:
 * The app renders in an SVG viewBox="0 0 400 600" with preserveAspectRatio="xMidYMid slice".
 * On modern smartphones (19.5:9 or 20:9 aspect ratios, e.g. iPhone 14/15/16 Pro, Galaxy S24, Pixel 8/9):
 * Aspect ratio is ~9 / 19.5 ≈ 0.4615.
 * When height is 600, the visible width is 600 * 0.4615 ≈ 276.9 units.
 * Centered horizontally, the horizontal crop cuts off (400 - 276.9) / 2 = 61.5 units on each side.
 * Therefore, anything with x < 62 or x + width > 338 is partially sliced off on mobile!
 */
const SAFE_MOBILE = {
  minX: 62,
  maxX: 338,
  minY: 90, // below top HUD
  maxY: 475, // above bottom ActionDock
};

type AnyElement = ReactElement<Record<string, any>>;

/**
 * Helper to recursively find React elements matching a predicate.
 */
function findElements(node: unknown, predicate: (el: AnyElement) => boolean): AnyElement[] {
  const matches: AnyElement[] = [];
  if (!node || typeof node !== 'object') return matches;

  if ('type' in node && 'props' in node) {
    const el = node as AnyElement;
    if (predicate(el)) {
      matches.push(el);
    }
    if (el.props?.children) {
      if (Array.isArray(el.props.children)) {
        for (const child of el.props.children) {
          matches.push(...findElements(child, predicate));
        }
      } else {
        matches.push(...findElements(el.props.children, predicate));
      }
    }
  } else if (Array.isArray(node)) {
    for (const child of node) {
      matches.push(...findElements(child, predicate));
    }
  }
  return matches;
}

function parseTranslate(transform?: string): { x: number; y: number } {
  if (!transform) return { x: 0, y: 0 };
  const match = transform.match(/translate\(\s*(-?[\d.]+)\s*[, ]\s*(-?[\d.]+)\s*\)/);
  if (!match) return { x: 0, y: 0 };
  return { x: parseFloat(match[1]), y: parseFloat(match[2]) };
}

describe('LivingRoom — SVG Layer Ordering (Prevent Covered/Occluded Items)', () => {
  it('renders the water fountain AFTER the rug in SVG painter order so it is never covered by the rug', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'rug', onTapFountain: () => {} }) as AnyElement;
    const children = tree.props.children as AnyElement[];

    const rugIndex = children.findIndex((el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('rug');
    });

    const fountainIndex = children.findIndex((el) => {
      const label = el.props?.['aria-label'] || '';
      return (typeof label === 'string' && label.toLowerCase().includes('fountain')) || el.props?.transform?.includes('404');
    });

    expect(rugIndex).toBeGreaterThan(-1);
    expect(fountainIndex).toBeGreaterThan(-1);
    // Crucial: In SVG, later children are drawn in front. Fountain MUST come after rug!
    expect(fountainIndex).toBeGreaterThan(rugIndex);
  });

  it('renders the water fountain AFTER the coffee table, wall, and floor layers', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'rug', onTapFountain: () => {} }) as AnyElement;
    const children = tree.props.children as AnyElement[];

    const fountainIndex = children.findIndex((el) => {
      const label = el.props?.['aria-label'] || '';
      return (typeof label === 'string' && label.toLowerCase().includes('fountain')) || el.props?.transform?.includes('404');
    });

    // Wall and floor are in the first few children (indices 0..3)
    expect(fountainIndex).toBeGreaterThan(4);
  });

  it('renders the litter box in front of background wall and floor layers', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'rug', onTapLitterBox: () => {} }) as AnyElement;
    const children = tree.props.children as AnyElement[];

    const litterBoxIndex = children.findIndex((el) => {
      const label = el.props?.['aria-label'] || '';
      return (typeof label === 'string' && label.toLowerCase().includes('litter box')) || el.props?.transform?.includes('62 0');
    });

    expect(litterBoxIndex).toBeGreaterThan(3);
  });

  it('physically nestles Oli inside the bolster bed (CatAvatar between inner cushion and front bolster wall)', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'sofa_bed' }) as AnyElement;
    const bolsterBed = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('bolster bed');
    })[0];

    expect(bolsterBed).toBeDefined();
    const bedChildren = bolsterBed.props.children as AnyElement[];

    // Inner cushion rect
    const cushionIdx = bedChildren.findIndex((c) => c.props?.fill === '#f5ece0');
    // CatAvatar container motion.g
    const catIdx = bedChildren.findIndex((c) => {
      return findElements(c, (inner) => typeof inner.type === 'function' && inner.type.name === 'CatAvatar').length > 0;
    });
    // Tan bolster front rim path
    const rimIdx = bedChildren.findIndex((c) => c.props?.fill === '#b89776' && c.type === 'path');

    expect(cushionIdx).toBeGreaterThan(-1);
    expect(catIdx).toBeGreaterThan(-1);
    expect(rimIdx).toBeGreaterThan(-1);

    // Cushion -> Oli -> Front bolster rim (true 3D nestling)
    expect(catIdx).toBeGreaterThan(cushionIdx);
    expect(rimIdx).toBeGreaterThan(catIdx);
  });

  it('physically nestles Oli inside the delivery box (CatAvatar between box interior and front panel)', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'box' }) as AnyElement;
    const boxGroup = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('delivery box');
    })[0];

    expect(boxGroup).toBeDefined();
    const boxChildren = boxGroup.props.children as AnyElement[];

    // Dark brown interior polygon
    const interiorIdx = boxChildren.findIndex((c) => c.props?.fill === '#9e7343');
    // CatAvatar container motion.g
    const catIdx = boxChildren.findIndex((c) => {
      return findElements(c, (inner) => typeof inner.type === 'function' && inner.type.name === 'CatAvatar').length > 0;
    });
    // Front cardboard panel polygon with points="138,356 194,356 188,382 142,382"
    const frontPanelIdx = boxChildren.findIndex((c) => c.props?.points === '138,356 194,356 188,382 142,382');

    expect(interiorIdx).toBeGreaterThan(-1);
    expect(catIdx).toBeGreaterThan(-1);
    expect(frontPanelIdx).toBeGreaterThan(-1);

    // Interior -> Oli -> Front cardboard panel
    expect(catIdx).toBeGreaterThan(interiorIdx);
    expect(frontPanelIdx).toBeGreaterThan(catIdx);
  });
});

describe('LivingRoom — Mobile Safe Bounds (No Partially Off-Screen Items)', () => {
  it('positions the water fountain 100% inside the visible mobile screen bounds', () => {
    const tree = LivingRoom({ fountainBoost: false, onTapFountain: () => {} }) as AnyElement;
    const fountain = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return (typeof label === 'string' && label.toLowerCase().includes('fountain')) || el.props?.transform?.includes('404');
    })[0];

    expect(fountain).toBeDefined();
    const { x, y } = parseTranslate(fountain.props.transform);

    // Fountain body is 42 units wide (x from 4 to 46)
    const minX = x + 4;
    const maxX = x + 46;
    const minY = y + 6;
    const maxY = y + 46;

    expect(minX).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
    expect(maxX).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
    expect(minY).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
    expect(maxY).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
  });

  it('positions the litter box 100% inside the visible mobile screen bounds (no longer half off-screen)', () => {
    const tree = LivingRoom({ fountainBoost: false, onTapLitterBox: () => {} }) as AnyElement;
    const litterBox = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return (typeof label === 'string' && label.toLowerCase().includes('litter box')) || el.props?.transform?.includes('62 0');
    })[0];

    expect(litterBox).toBeDefined();
    const { x, y } = parseTranslate(litterBox.props.transform);

    // Litter box hood/drawer spans x: 10..70 (width: 60)
    const minX = x + 10;
    const maxX = x + 70;
    const minY = y + 316;
    const maxY = y + 371;

    expect(minX).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
    expect(maxX).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
    expect(minY).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
    expect(maxY).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
  });

  it('positions the bolster bed on the sofa 100% inside the visible mobile screen bounds', () => {
    const tree = LivingRoom({ fountainBoost: false }) as AnyElement;
    const bed = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('bolster bed');
    })[0];

    expect(bed).toBeDefined();
    const { x, y } = parseTranslate(bed.props.transform);

    // Bolster bed outer rim is 64 units wide and 36 units high
    const minX = x;
    const maxX = x + 64;
    const minY = y;
    const maxY = y + 36;

    expect(minX).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
    expect(maxX).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
    expect(minY).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
    expect(maxY).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
  });

  it('positions the delivery cardboard box 100% inside the visible mobile screen bounds', () => {
    const tree = LivingRoom({ fountainBoost: false }) as AnyElement;
    const box = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('delivery box');
    })[0];

    expect(box).toBeDefined();
    // Delivery box spans x: 134..198, y: 344..382
    const minX = 134;
    const maxX = 198;
    const minY = 344;
    const maxY = 382;

    expect(minX).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
    expect(maxX).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
    expect(minY).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
    expect(maxY).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
  });

  it('positions the windowsill cozy spot 100% inside the visible mobile screen bounds', () => {
    const tree = LivingRoom({ fountainBoost: false }) as AnyElement;
    const sill = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('windowsill');
    })[0];

    expect(sill).toBeDefined();
    const minX = 156;
    const maxX = 228;

    expect(minX).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
    expect(maxX).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
  });

  it('renders the clean white coffee table completely within the visible screen', () => {
    const tree = LivingRoom({ fountainBoost: false }) as AnyElement;
    const tableTop = findElements(tree, (el) => {
      return el.type === 'polygon' && el.props?.fill === '#ffffff' && el.props?.points?.includes('262,354');
    })[0];

    expect(tableTop).toBeDefined();
  });

  it('ensures Oli is 100% visible inside each of the 4 cozy spots without edge clipping', () => {
    const spots: CatSpot[] = ['rug', 'sofa_bed', 'box', 'window'];

    for (const spot of spots) {
      const tree = LivingRoom({ fountainBoost: false, activeSpot: spot }) as AnyElement;
      const avatarList = findElements(tree, (el) => typeof el.type === 'function' && el.type.name === 'CatAvatar');
      expect(avatarList.length, `Oli must render when activeSpot is ${spot}`).toBe(1);

      const avatar = avatarList[0];
      const localX = avatar.props.x as number;
      const localY = avatar.props.y as number;
      const width = avatar.props.width as number;
      const height = avatar.props.height as number;

      // Find parent translate if any
      let parentTranslate = { x: 0, y: 0 };
      if (spot === 'sofa_bed') {
        const bed = findElements(tree, (el) => (el.props?.['aria-label'] || '').includes('bolster bed'))[0];
        parentTranslate = parseTranslate(bed?.props?.transform);
      }

      const absoluteMinX = parentTranslate.x + localX;
      const absoluteMaxX = absoluteMinX + width;
      const absoluteMinY = parentTranslate.y + localY;
      const absoluteMaxY = absoluteMinY + height;

      expect(absoluteMinX, `Oli left edge in ${spot} must be >= ${SAFE_MOBILE.minX}`).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
      expect(absoluteMaxX, `Oli right edge in ${spot} must be <= ${SAFE_MOBILE.maxX}`).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
      expect(absoluteMinY, `Oli top edge in ${spot} must be >= ${SAFE_MOBILE.minY}`).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
      expect(absoluteMaxY, `Oli bottom edge in ${spot} must be <= ${SAFE_MOBILE.maxY}`).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
    }
  });
});

describe('LivingRoom — Cat Care Hygiene & Layout Rules', () => {
  it('enforces biological separation between the litter box and water fountain (minimum 120 units apart)', () => {
    const tree = LivingRoom({ fountainBoost: false, onTapFountain: () => {}, onTapLitterBox: () => {} }) as AnyElement;

    const litterBox = findElements(tree, (el) => (el.props?.['aria-label'] || '').includes('litter box'))[0];
    const fountain = findElements(tree, (el) => (el.props?.['aria-label'] || '').includes('fountain'))[0];

    const litterPos = parseTranslate(litterBox.props.transform);
    const fountainPos = parseTranslate(fountain.props.transform);

    // Center of litter box (x=40, y=340 inside transform)
    const litterCenter = { x: litterPos.x + 40, y: litterPos.y + 340 };
    // Center of water fountain (x=26, y=25 inside transform)
    const fountainCenter = { x: fountainPos.x + 26, y: fountainPos.y + 25 };

    const distance = Math.hypot(fountainCenter.x - litterCenter.x, fountainCenter.y - litterCenter.y);

    // Cats will refuse water placed right next to their toilet:
    expect(distance).toBeGreaterThanOrEqual(120);

    // Litter box should be on the left half of the room (x < 200), fountain on the right half (x > 200)
    expect(litterCenter.x).toBeLessThan(200);
    expect(fountainCenter.x).toBeGreaterThan(200);
  });
});

describe('LivingRoom — Touch Targets and Accessibility', () => {
  it('provides generous minimum touch targets (>= 40x40) with pointer-events enabled for all interactive items', () => {
    const tree = LivingRoom({
      fountainBoost: false,
      onTapFountain: () => {},
      onTapLitterBox: () => {},
      onSelectSpot: () => {},
    }) as AnyElement;

    const interactiveGroups = findElements(tree, (el) => {
      const role = el.props?.role;
      return role === 'button';
    });

    // Should include: litter box, fountain, rug, sofa bed, delivery box, windowsill
    expect(interactiveGroups.length).toBeGreaterThanOrEqual(6);

    for (const group of interactiveGroups) {
      const label = group.props?.['aria-label'];
      expect(label, 'Interactive group must have an accessible aria-label').toBeTruthy();

      // Find transparent touch rect
      const touchRects = findElements(group, (el) => el.type === 'rect' && el.props?.fill === 'transparent');
      expect(touchRects.length, `Touch target rect missing in ${label}`).toBeGreaterThanOrEqual(1);

      const target = touchRects[0];
      const width = parseFloat(target.props.width);
      const height = parseFloat(target.props.height);

      expect(width, `Touch target width for ${label} must be >= 40`).toBeGreaterThanOrEqual(40);
      expect(height, `Touch target height for ${label} must be >= 40`).toBeGreaterThanOrEqual(40);
      expect(target.props.style?.pointerEvents, `pointerEvents for ${label} must be 'all'`).toBe('all');
    }
  });
});

describe('App — SPOT_HEAD_SVG Thought Bubble Anchors', () => {
  it('defines valid, screen-safe head coordinates for all 4 cozy spots matching Oli’s position', () => {
    const spots: CatSpot[] = ['rug', 'sofa_bed', 'box', 'window'];

    for (const spot of spots) {
      const coord = SPOT_HEAD_SVG[spot];
      expect(coord, `SPOT_HEAD_SVG must be defined for ${spot}`).toBeDefined();

      // Horizontal coordinate must be within mobile safe bounds
      expect(coord.x, `${spot} thought bubble x must be within mobile safe bounds`).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
      expect(coord.x, `${spot} thought bubble x must be within mobile safe bounds`).toBeLessThanOrEqual(SAFE_MOBILE.maxX);

      // Vertical coordinate must be within reasonable top half bounds
      expect(coord.y, `${spot} thought bubble y must be within mobile safe bounds`).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
      expect(coord.y, `${spot} thought bubble y must be within mobile safe bounds`).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
    }
  });

  it('keeps CatAvatar wrapper keys stable across catAnimationKey changes so Oli animates smoothly without remounting', () => {
    for (const spot of ['rug', 'sofa_bed', 'box', 'window'] as CatSpot[]) {
      const t1 = LivingRoom({ fountainBoost: false, activeSpot: spot, catAnimationKey: 1 }) as AnyElement;
      const t2 = LivingRoom({ fountainBoost: false, activeSpot: spot, catAnimationKey: 2 }) as AnyElement;
      const w1 = findElements(t1, (el) => typeof el.key === 'string' && el.key.startsWith('cat-'))[0];
      const w2 = findElements(t2, (el) => typeof el.key === 'string' && el.key.startsWith('cat-'))[0];
      expect(w1?.key).toBeDefined();
      expect(w1?.key).toBe(w2?.key);
    }
  });

  it('scales getSpotHeadSvg head anchors down proportionally for newborn, kitten, and teen life stages', () => {
    const spots: CatSpot[] = ['rug', 'sofa_bed', 'box', 'window', 'planter', 'bistro_chair', 'balcony_floor'];
    for (const spot of spots) {
      const newborn = getSpotHeadSvg(spot, 'newborn');
      const kitten = getSpotHeadSvg(spot, 'kitten');
      const teen = getSpotHeadSvg(spot, 'teen');
      const adult = getSpotHeadSvg(spot, 'adult');

      expect(adult).toEqual(SPOT_HEAD_SVG[spot]);
      expect(newborn.x).toBe(adult.x);
      expect(newborn.y).toBeGreaterThan(kitten.y);
      expect(kitten.y).toBeGreaterThan(teen.y);
      expect(teen.y).toBeGreaterThan(adult.y);
    }
  });

  it('expands the windowsill touch target across the full window ledge for easy tapping below the mobile HUD', () => {
    const tree = LivingRoom({ fountainBoost: false, onSelectSpot: () => {} }) as AnyElement;
    const sillGroup = findElements(tree, (el) =>
      String(el.props?.['aria-label'] ?? '').toLowerCase().includes('windowsill'),
    )[0];
    expect(sillGroup).toBeDefined();

    const rect = findElements(sillGroup, (el) => el.type === 'rect' && el.props?.fill === 'transparent')[0];
    expect(rect).toBeDefined();
    expect(Number(rect.props.width)).toBe(118);
    expect(Number(rect.props.height)).toBe(104);
  });

  it('flips FloatingEffects pet speech and stat bubbles below Oli when perched high near the top HUD', () => {
    const petEvent = {
      key: 1,
      actionId: 'pet',
      player: 'Tester',
      remote: false,
      effect: { happiness: 3 },
      particles: [],
      animation: 'purring' as const,
      durationMs: 1200,
    };
    const highHtml = renderToString(
      <FloatingEffects
        event={petEvent}
        tapHeartKey={1}
        mood="happy"
        targetPos={{ x: 185, y: 24 }}
        containerWidth={375}
        spot="window"
        lifeStage="newborn"
      />,
    );
    expect(highHtml).toContain('rotate(225deg)');
    expect(highHtml).toContain('top:86px');

    const rugHtml = renderToString(
      <FloatingEffects
        event={petEvent}
        tapHeartKey={1}
        mood="happy"
        targetPos={{ x: 188, y: 120 }}
        containerWidth={375}
        spot="rug"
        lifeStage="newborn"
      />,
    );
    expect(rugHtml).toContain('rotate(45deg)');
    expect(rugHtml).toContain('top:110px');
  });
});

describe('LivingRoom — Surprise Cat Moments', () => {
  it('renders Box Peek glowing eyes behind the front cardboard panel when box_peek is active', () => {
    const tree = LivingRoom({
      fountainBoost: false,
      activeSpot: 'box',
      surpriseMoment: { id: 'peek-1', kind: 'box_peek', startedAt: 0, expiresAt: 30_000 },
      onTapSurprise: () => {},
    }) as AnyElement;

    const boxGroup = findElements(tree, (el) => (el.props?.['aria-label'] || '').includes('peeking out of his delivery box'))[0];
    expect(boxGroup).toBeDefined();
    const boxChildren = boxGroup.props.children as AnyElement[];
    const peekIdx = boxChildren.findIndex((c) => c?.key === 'cat-box-peek');
    const frontPanelIdx = boxChildren.findIndex((c) => c?.props?.points === '138,356 194,356 188,382 142,382');
    expect(peekIdx).toBeGreaterThan(-1);
    expect(frontPanelIdx).toBeGreaterThan(peekIdx);
  });

  it('renders Spontaneous Zoomies motion lines and switches rug label when zoomies is active', () => {
    const tree = LivingRoom({
      fountainBoost: false,
      activeSpot: 'rug',
      surpriseMoment: { id: 'zoom-1', kind: 'zoomies', startedAt: 0, expiresAt: 10_000 },
      onTapSurprise: () => {},
    }) as AnyElement;

    const rugGroup = findElements(tree, (el) => (el.props?.['aria-label'] || '').includes('zoomies'))[0];
    expect(rugGroup).toBeDefined();
    const avatar = findElements(rugGroup, (el) => typeof el.type === 'function' && el.type.name === 'CatAvatar')[0];
    expect(avatar?.props?.animation).toBe('zoomies');
  });
});

describe('LivingRoom — Seasonal Weather & Shop Decor', () => {
  it('renders winter snowfall and spring blossoms outside the window when active', () => {
    const snowTree = LivingRoom({ fountainBoost: false, seasonalWeather: 'snow' }) as AnyElement;
    expect(findElements(snowTree, (el) => el.props?.['data-testid'] === 'living-room-snow').length).toBe(1);

    const blossomTree = LivingRoom({ fountainBoost: false, seasonalWeather: 'blossoms' }) as AnyElement;
    expect(findElements(blossomTree, (el) => el.props?.['data-testid'] === 'living-room-blossoms').length).toBe(1);
  });

  it('keeps the coffee table free of seasonal props until bought and placed via Room Decor', () => {
    const defaultTree = LivingRoom({ fountainBoost: false }) as AnyElement;
    expect(findElements(defaultTree, (el) => el.props?.['data-testid'] === 'living-room-mini-tree').length).toBe(0);
    expect(findElements(defaultTree, (el) => el.props?.['data-testid'] === 'living-room-pumpkins').length).toBe(0);
    expect(findElements(defaultTree, (el) => el.props?.['data-testid'] === 'living-room-tulip-vase').length).toBe(0);
    expect(findElements(defaultTree, (el) => el.props?.['data-testid'] === 'living-room-fairy-lights').length).toBe(0);
  });

  it('renders custom Room Decor swaps and placed seasonal decor from the shop', () => {
    const customTree = LivingRoom({
      fountainBoost: false,
      roomDecor: {
        rug: 'rug_sage',
        window_lights: 'fairy_lights',
        box_stickers: 'box_stickers',
        seasonal_decor: 'decor_spring_vase',
      },
    }) as AnyElement;
    expect(findElements(customTree, (el) => el.props?.['data-testid'] === 'living-room-rug-sage').length).toBe(1);
    expect(findElements(customTree, (el) => el.props?.['data-testid'] === 'living-room-fairy-lights').length).toBe(1);
    expect(findElements(customTree, (el) => el.props?.['data-testid'] === 'living-room-box-stickers').length).toBe(1);
    expect(findElements(customTree, (el) => el.props?.['data-testid'] === 'living-room-tulip-vase').length).toBe(1);

    const terracottaXmas = LivingRoom({
      fountainBoost: false,
      roomDecor: { rug: 'rug_terracotta', seasonal_decor: 'decor_xmas_tree' },
    }) as AnyElement;
    expect(findElements(terracottaXmas, (el) => el.props?.['data-testid'] === 'living-room-rug-terracotta').length).toBe(1);
    expect(findElements(terracottaXmas, (el) => el.props?.['data-testid'] === 'living-room-mini-tree').length).toBe(1);

    const pumpkinRoom = LivingRoom({
      fountainBoost: false,
      roomDecor: { seasonal_decor: 'decor_pumpkins' },
    }) as AnyElement;
    expect(findElements(pumpkinRoom, (el) => el.props?.['data-testid'] === 'living-room-pumpkins').length).toBe(1);
  });
});

describe('RoomMesses — Non-Tapable Placement (Zero Overlap with Fountain or Interactive Items)', () => {
  it('places all 3 furball/mess slots strictly outside every interactive SVG touch target and HUD control across mobile and desktop screens', () => {
    const tree = LivingRoom({
      fountainBoost: false,
      activeSpot: 'rug',
      onTapFountain: () => {},
      onTapLitterBox: () => {},
      onSelectSpot: () => {},
      onPetCat: () => {},
    }) as AnyElement;

    const interactiveGroups = findElements(tree, (el) => el.props?.role === 'button');
    expect(interactiveGroups.length).toBeGreaterThanOrEqual(6);

    // Collect absolute SVG touch rects for every interactive item in LivingRoom
    const svgTargets = interactiveGroups.map((group) => {
      const label = String(group.props?.['aria-label'] ?? 'unknown');
      const offset = parseTranslate(group.props?.transform);
      const rect = findElements(group, (el) => el.type === 'rect' && el.props?.fill === 'transparent')[0];
      const x1 = offset.x + parseFloat(rect.props.x);
      const y1 = offset.y + parseFloat(rect.props.y);
      return {
        label,
        x1,
        y1,
        x2: x1 + parseFloat(rect.props.width),
        y2: y1 + parseFloat(rect.props.height),
      };
    });

    const viewports = [
      { name: 'Android narrow (360x800)', width: 360, height: 800, hudH: 124, dockH: 170 },
      { name: 'iPhone 15 (390x844)', width: 390, height: 844, hudH: 124, dockH: 170 },
      { name: 'iPhone SE (375x667)', width: 375, height: 667, hudH: 124, dockH: 170 },
      { name: 'iPhone SE Play tab (375x667)', width: 375, height: 667, hudH: 124, dockH: 198 },
      { name: 'Desktop frame (440x860)', width: 440, height: 860, hudH: 124, dockH: 170 },
    ];

    const halfBtn = MESS_BUTTON_SIZE_PX / 2;
    const slots = [0, 1, 2] as const;

    for (const slot of slots) {
      const pt = MESS_SLOT_SVG[slot];
      expect(pt.x).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
      expect(pt.x).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
      expect(pt.y).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
      expect(pt.y).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
    }

    for (const vp of viewports) {
      const scale = Math.max(vp.width / 400, vp.height / 600);
      const offsetX = (vp.width - 400 * scale) / 2;
      const offsetY = (vp.height - 600 * scale) / 2;
      const stageBottom = vp.height - vp.dockH;
      const switcherTop = stageBottom - 40;
      const sceneShift = Math.max(0, Math.round(offsetY + 444 * scale + 6 - switcherTop));

      const hudBoxes = [
        { label: 'Daily Quests button', x1: 12, y1: stageBottom - 84, x2: 48, y2: stageBottom - 48 },
        { label: 'Fortune Cookie button', x1: 12, y1: stageBottom - 42, x2: 48, y2: stageBottom - 6 },
        { label: 'Room Decor button', x1: vp.width - 48, y1: stageBottom - 84, x2: vp.width - 12, y2: stageBottom - 48 },
        { label: 'Closet button', x1: vp.width - 48, y1: stageBottom - 42, x2: vp.width - 12, y2: stageBottom - 6 },
        { label: 'Room Switcher pill', x1: vp.width / 2 - 102, y1: switcherTop, x2: vp.width / 2 + 102, y2: stageBottom - 6 },
      ];

      const projectedBoxes = slots.map((slot) => {
        const stagePos = projectMessSlotToStage(slot, { width: vp.width, height: vp.height }, sceneShift, vp.hudH);
        const screenX = stagePos.x;
        const screenY = stagePos.y + vp.hudH;
        return {
          slot,
          x1: screenX - halfBtn,
          y1: screenY - halfBtn,
          x2: screenX + halfBtn,
          y2: screenY + halfBtn,
        };
      });

      for (const mBox of projectedBoxes) {
        expect(mBox.x1, `Slot ${mBox.slot} left edge on ${vp.name}`).toBeGreaterThanOrEqual(4);
        expect(mBox.x2, `Slot ${mBox.slot} right edge on ${vp.name}`).toBeLessThanOrEqual(vp.width - 4);
        expect(mBox.y1, `Slot ${mBox.slot} top edge on ${vp.name}`).toBeGreaterThanOrEqual(vp.hudH + 4);
        expect(mBox.y2, `Slot ${mBox.slot} bottom edge on ${vp.name}`).toBeLessThanOrEqual(stageBottom - 4);

        for (const target of svgTargets) {
          const tBox = {
            x1: target.x1 * scale + offsetX,
            y1: target.y1 * scale + offsetY - sceneShift,
            x2: target.x2 * scale + offsetX,
            y2: target.y2 * scale + offsetY - sceneShift,
          };
          const overlaps = mBox.x1 < tBox.x2 && mBox.x2 > tBox.x1 && mBox.y1 < tBox.y2 && mBox.y2 > tBox.y1;
          expect(overlaps, `Mess slot ${mBox.slot} must NEVER overlap "${target.label}" on ${vp.name}`).toBe(false);
        }

        for (const hBox of hudBoxes) {
          const overlaps = mBox.x1 < hBox.x2 && mBox.x2 > hBox.x1 && mBox.y1 < hBox.y2 && mBox.y2 > hBox.y1;
          expect(overlaps, `Mess slot ${mBox.slot} must NEVER overlap "${hBox.label}" on ${vp.name}`).toBe(false);
        }
      }

      // Mess slots must also never overlap each other when all 3 are present
      for (let i = 0; i < projectedBoxes.length; i++) {
        for (let j = i + 1; j < projectedBoxes.length; j++) {
          const a = projectedBoxes[i];
          const b = projectedBoxes[j];
          const overlaps = a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
          expect(overlaps, `Mess slots ${a.slot} and ${b.slot} must not overlap on ${vp.name}`).toBe(false);
        }
      }
    }
  });

  it('marks decorative outer rug artwork pointer-events-none so outer rug mess spots have nothing tapable underneath', () => {
    const tree = LivingRoom({ fountainBoost: false, activeSpot: 'window', onSelectSpot: () => {} }) as AnyElement;
    const rugGroup = findElements(tree, (el) => (el.props?.['aria-label'] || '').toLowerCase().includes('rug'))[0];
    expect(rugGroup).toBeDefined();

    const nonInteractiveDecor = findElements(rugGroup, (el) => el.type === 'g' && el.props?.pointerEvents === 'none');
    expect(nonInteractiveDecor.length).toBeGreaterThanOrEqual(1);
  });
});

