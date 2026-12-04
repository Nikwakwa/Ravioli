import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RoomDecorDrawer } from './RoomDecorDrawer';

describe('RoomDecorDrawer component', () => {
  it('renders Living Room, Seasonal, and Balcony Plants sections and locks out-of-season items', () => {
    const decDate = new Date(2026, 11, 4, 12); // Dec 4 (Christmas season)
    const html = renderToStaticMarkup(
      <RoomDecorDrawer churuStash={8} now={decDate} onBuy={vi.fn(() => true)} onClose={vi.fn()} />,
    );

    expect(html).toContain('Room Decor');
    expect(html).toContain('Living Room');
    expect(html).toContain('Seasonal');
    expect(html).toContain('Balcony Plants');
    expect(html).toContain('Terracotta Rug');
    expect(html).toContain('Mini Christmas Tree');
    expect(html).toContain('Buy 🍬 8');
    // Pumpkins and Spring Tulips are locked outside Halloween / Spring
    expect(html).toContain('Around Halloween');
    expect(html).toContain('In spring');
    // In-season Mini Christmas Tree appears ahead of out-of-season Pumpkins
    expect(html.indexOf('Mini Christmas Tree')).toBeLessThan(html.indexOf('Cozy Pumpkins'));
    expect(html).toContain('🍬 8 to spend');
  });

  it('unlocks Cozy Pumpkins around Halloween while locking Christmas and Spring decor', () => {
    const halloweenDate = new Date(2026, 9, 28, 12); // Oct 28
    const html = renderToStaticMarkup(
      <RoomDecorDrawer churuStash={4} now={halloweenDate} onBuy={vi.fn(() => true)} onClose={vi.fn()} />,
    );

    expect(html).toContain('Buy 🍬 4');
    expect(html).toContain('Around Christmas');
    expect(html).toContain('In spring');
    expect(html.indexOf('Cozy Pumpkins')).toBeLessThan(html.indexOf('Mini Christmas Tree'));
  });
});
