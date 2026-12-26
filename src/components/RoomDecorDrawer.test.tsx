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
    expect(html).toContain('🍬 8');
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

    expect(html).toContain('🍬 4');
    expect(html).toContain('Around Christmas');
    expect(html).toContain('In spring');
    expect(html.indexOf('Cozy Pumpkins')).toBeLessThan(html.indexOf('Mini Christmas Tree'));
  });

  it('renders the live room preview bar for buyable items and includes a room switcher for seasonal decor', () => {
    const decDate = new Date(2026, 11, 25, 12);
    const rugPreviewHtml = renderToStaticMarkup(
      <RoomDecorDrawer
        churuStash={5}
        now={decDate}
        previewId="rug_terracotta"
        onBuy={vi.fn(() => true)}
        onClose={vi.fn()}
      />,
    );

    expect(rugPreviewHtml).toContain('Preview');
    expect(rugPreviewHtml).toContain('Terracotta Rug');
    expect(rugPreviewHtml).toContain('Warm sunset rug');
    expect(rugPreviewHtml).toContain('Back to shop');
    expect(rugPreviewHtml).toContain('Buy 🍬 3');
    expect(rugPreviewHtml).not.toContain('Switch preview room');

    const seasonalPreviewHtml = renderToStaticMarkup(
      <RoomDecorDrawer
        churuStash={8}
        now={decDate}
        previewId="decor_xmas_tree"
        onBuy={vi.fn(() => true)}
        onClose={vi.fn()}
      />,
    );

    expect(seasonalPreviewHtml).toContain('Mini Christmas Tree');
    expect(seasonalPreviewHtml).toContain('Buy 🍬 8');
    expect(seasonalPreviewHtml).toContain('Switch preview room');
  });

  it('refuses to preview locked items that are too expensive or out of season', () => {
    const decDate = new Date(2026, 11, 25, 12);

    // Too expensive (only 2 Churus, Terracotta Rug costs 3)
    const unaffordableHtml = renderToStaticMarkup(
      <RoomDecorDrawer
        churuStash={2}
        now={decDate}
        previewId="rug_terracotta"
        onBuy={vi.fn(() => true)}
        onClose={vi.fn()}
      />,
    );
    expect(unaffordableHtml).not.toContain('Back to shop');
    expect(unaffordableHtml).toContain('🍬 3 · need 1');

    // Out of season (Cozy Pumpkins in December, even with 99 Churus)
    const outOfSeasonHtml = renderToStaticMarkup(
      <RoomDecorDrawer
        churuStash={99}
        now={decDate}
        previewId="decor_pumpkins"
        onBuy={vi.fn(() => true)}
        onClose={vi.fn()}
      />,
    );
    expect(outOfSeasonHtml).not.toContain('Back to shop');
    expect(outOfSeasonHtml).toContain('Around Halloween');
  });
});
