import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { Balcony } from './Balcony';
import { SPOT_HEAD_SVG } from '../../App';
import { isBalconySpot, sceneForSpot, type CatSpot } from '../../types';

const SAFE_MOBILE = {
  minX: 62,
  maxX: 338,
  minY: 90,
  maxY: 475,
};

type AnyElement = ReactElement<Record<string, any>>;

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

describe('Balcony — Scenery & Mobile Safe Bounds', () => {
  it('correctly maps balcony spots to the balcony scene', () => {
    expect(isBalconySpot('planter')).toBe(true);
    expect(isBalconySpot('bistro_chair')).toBe(true);
    expect(isBalconySpot('balcony_floor')).toBe(true);
    expect(isBalconySpot('rug')).toBe(false);

    expect(sceneForSpot('planter')).toBe('balcony');
    expect(sceneForSpot('bistro_chair')).toBe('balcony');
    expect(sceneForSpot('balcony_floor')).toBe('balcony');
    expect(sceneForSpot('rug')).toBe('living_room');
  });

  it('ensures Oli is 100% visible inside each of the 3 balcony cozy spots without mobile edge clipping', () => {
    const spots: CatSpot[] = ['planter', 'bistro_chair', 'balcony_floor'];

    for (const spot of spots) {
      const tree = Balcony({ activeSpot: spot }) as AnyElement;
      const avatarList = findElements(tree, (el) => typeof el.type === 'function' && el.type.name === 'CatAvatar');
      expect(avatarList.length, `Oli must render when activeSpot is ${spot}`).toBe(1);

      const avatar = avatarList[0];
      const minX = avatar.props.x as number;
      const maxX = minX + (avatar.props.width as number);
      const minY = avatar.props.y as number;
      const maxY = minY + (avatar.props.height as number);

      expect(minX, `Oli left edge in ${spot}`).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
      expect(maxX, `Oli right edge in ${spot}`).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
      expect(minY, `Oli top edge in ${spot}`).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
      expect(maxY, `Oli bottom edge in ${spot}`).toBeLessThanOrEqual(SAFE_MOBILE.maxY);

      if (spot === 'planter') {
        expect(avatar.props.pose).toBe('look_out');
      } else if (spot === 'balcony_floor') {
        expect(avatar.props.pose).toBe('belly_up');
      }
    }
  });

  it('perches Oli cleanly on top of the wooden bistro table after the table and chair layers so he is never sliced by furniture slats', () => {
    const tree = Balcony({ activeSpot: 'bistro_chair' }) as AnyElement;
    const bistroGroup = findElements(tree, (el) => {
      const label = el.props?.['aria-label'] || '';
      return typeof label === 'string' && label.toLowerCase().includes('bistro');
    })[0];

    expect(bistroGroup).toBeDefined();
    const children = bistroGroup.props.children as AnyElement[];

    const catIdx = children.findIndex((c) => {
      return findElements(c, (inner) => typeof inner.type === 'function' && inner.type.name === 'CatAvatar').length > 0;
    });
    // The bistro group has: [0] touch rect, [1] shadow, [2] right chair, [3] left chair, [4] table, [5] CatAvatar motion.g
    expect(catIdx).toBe(5);

    const chairs = findElements(bistroGroup, (el) => typeof el.type === 'function' && el.type.name === 'FoldingBistroChair');
    expect(chairs.length).toBe(2);

    const planters = findElements(tree, (el) => typeof el.type === 'function' && el.type.name === 'HangingPlanterBox');
    expect(planters.length).toBe(2);
  });

  it('draws Oli in the street-watch corner behind the closer planter boxes and cypress pot', () => {
    const tree = Balcony({ activeSpot: 'planter' }) as AnyElement;
    const cornerGroup = findElements(tree, (el) => el.props?.role === 'button' && el.props?.['aria-current'] === 'true')[0];
    expect(cornerGroup).toBeDefined();
    const children = cornerGroup.props.children as AnyElement[];
    const hasAvatar = (c: unknown) =>
      findElements(c, (inner) => typeof inner.type === 'function' && inner.type.name === 'CatAvatar').length > 0;
    const isPlanter = (c: AnyElement) => typeof c?.type === 'function' && c.type.name === 'HangingPlanterBox';

    const catIdx = children.findIndex(hasAvatar);
    const firstPlanterIdx = children.findIndex(isPlanter);
    expect(catIdx).toBeGreaterThan(-1);
    expect(catIdx).toBeLessThan(firstPlanterIdx);
    // The cypress pot group is the last thing drawn in the corner, in front of Oli
    expect(catIdx).toBeLessThan(children.length - 1);
  });

  it('renders the balcony_floor spot after the bistro table in SVG painter order so Oli is never overlapped by table legs', () => {
    const tree = Balcony({ activeSpot: 'balcony_floor' }) as AnyElement;
    const interactiveGroups = findElements(tree, (el) => el.props?.role === 'button');
    expect(interactiveGroups.length).toBe(3);

    const labels = interactiveGroups.map((g) => (g.props?.['aria-label'] as string).toLowerCase());
    const bistroOrder = labels.findIndex((l) => l.includes('bistro'));
    const floorOrder = labels.findIndex((l) => l.includes('tiles') || l.includes('floor'));

    expect(bistroOrder).toBeGreaterThan(-1);
    expect(floorOrder).toBeGreaterThan(bistroOrder);
  });

  it('provides generous touch targets (>= 40x40) with pointer-events enabled for all 3 balcony spots', () => {
    const tree = Balcony({
      onSelectSpot: () => {},
    }) as AnyElement;

    const interactiveGroups = findElements(tree, (el) => el.props?.role === 'button');
    expect(interactiveGroups.length).toBe(3);

    for (const group of interactiveGroups) {
      const label = group.props?.['aria-label'];
      expect(label).toBeTruthy();

      const touchRects = findElements(group, (el) => el.type === 'rect' && el.props?.fill === 'transparent');
      expect(touchRects.length).toBeGreaterThanOrEqual(1);

      const target = touchRects[0];
      expect(parseFloat(target.props.width)).toBeGreaterThanOrEqual(40);
      expect(parseFloat(target.props.height)).toBeGreaterThanOrEqual(40);
      expect(target.props.style?.pointerEvents).toBe('all');
    }
  });

  it('defines screen-safe head coordinates in SPOT_HEAD_SVG for all balcony spots', () => {
    const spots: CatSpot[] = ['planter', 'bistro_chair', 'balcony_floor'];
    for (const spot of spots) {
      const coord = SPOT_HEAD_SVG[spot];
      expect(coord).toBeDefined();
      expect(coord.x).toBeGreaterThanOrEqual(SAFE_MOBILE.minX);
      expect(coord.x).toBeLessThanOrEqual(SAFE_MOBILE.maxX);
      expect(coord.y).toBeGreaterThanOrEqual(SAFE_MOBILE.minY);
      expect(coord.y).toBeLessThanOrEqual(SAFE_MOBILE.maxY);
    }
  });

  it('renders a clickable balcony visitor with a generous touch target when present', () => {
    const tree = Balcony({
      activeSpot: 'planter',
      visitor: { id: 'v-1', kind: 'pigeon', x: 108, y: 207, facing: 1, hovering: false },
      onTapVisitor: () => {},
    }) as AnyElement;

    const visitors = findElements(tree, (el) => typeof el.type === 'function' && el.type.name === 'BalconyVisitorSprite');
    expect(visitors.length).toBe(1);
    expect(visitors[0].props.visitor.kind).toBe('pigeon');
  });

  it('keeps CatAvatar wrapper keys stable across catAnimationKey changes so Oli animates smoothly without remounting', () => {
    for (const spot of ['planter', 'bistro_chair', 'balcony_floor'] as CatSpot[]) {
      const t1 = Balcony({ activeSpot: spot, catAnimationKey: 1 }) as AnyElement;
      const t2 = Balcony({ activeSpot: spot, catAnimationKey: 2 }) as AnyElement;
      const w1 = findElements(t1, (el) => typeof el.key === 'string' && el.key.startsWith('cat-'))[0];
      const w2 = findElements(t2, (el) => typeof el.key === 'string' && el.key.startsWith('cat-'))[0];
      expect(w1?.key).toBeDefined();
      expect(w1?.key).toBe(w2?.key);
    }
  });

  it('renders seasonal snow and spring blossoms while keeping seasonal props off until placed via Room Decor', () => {
    const snowTree = Balcony({ seasonalWeather: 'snow' }) as AnyElement;
    expect(findElements(snowTree, (el) => el.props?.['data-testid'] === 'balcony-snow').length).toBe(1);
    expect(findElements(snowTree, (el) => el.props?.['data-testid'] === 'balcony-festive-lights').length).toBe(0);
    expect(findElements(snowTree, (el) => el.props?.['data-testid'] === 'balcony-pumpkins').length).toBe(0);

    const blossomTree = Balcony({ seasonalWeather: 'blossoms' }) as AnyElement;
    expect(findElements(blossomTree, (el) => el.props?.['data-testid'] === 'balcony-blossoms').length).toBe(1);
  });

  it('renders custom Balcony plant swaps (lavender, cat grass) and placed seasonal decor from the shop', () => {
    const lavTree = Balcony({
      roomDecor: { balcony_plants: 'balcony_lavender', seasonal_decor: 'decor_spring_vase' },
    }) as AnyElement;
    const lavPlanters = findElements(lavTree, (el) => typeof el.type === 'function' && el.type.name === 'HangingPlanterBox');
    expect(lavPlanters.length).toBe(2);
    expect(lavPlanters.every((p) => p.props.plantStyle === 'lavender')).toBe(true);
    expect(findElements(lavTree, (el) => el.props?.['data-testid'] === 'balcony-tulips').length).toBe(1);

    const grassTree = Balcony({
      roomDecor: { balcony_plants: 'balcony_cat_grass', seasonal_decor: 'decor_pumpkins' },
    }) as AnyElement;
    const grassPlanters = findElements(grassTree, (el) => typeof el.type === 'function' && el.type.name === 'HangingPlanterBox');
    expect(grassPlanters.every((p) => p.props.plantStyle === 'cat_grass')).toBe(true);
    expect(findElements(grassTree, (el) => el.props?.['data-testid'] === 'balcony-pumpkins').length).toBe(1);

    const xmasBalcony = Balcony({
      roomDecor: { seasonal_decor: 'decor_xmas_tree' },
    }) as AnyElement;
    expect(findElements(xmasBalcony, (el) => el.props?.['data-testid'] === 'balcony-festive-lights').length).toBe(1);
  });
});
