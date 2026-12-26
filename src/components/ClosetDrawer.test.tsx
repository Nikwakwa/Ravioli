import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClosetDrawer } from './ClosetDrawer';
import { setClosetPreview } from '../utils/closet';

describe('ClosetDrawer component', () => {
  afterEach(() => {
    setClosetPreview(null);
  });

  it('shows preview pills on affordable items while keeping unaffordable items locked', () => {
    const html = renderToStaticMarkup(
      <ClosetDrawer churuStash={4} onBuy={vi.fn(() => true)} onClose={vi.fn()} />,
    );

    expect(html).toContain('Oli’s Closet');
    expect(html).toContain('Tap what you can buy to try it on first.');
    expect(html).toContain('Red Bowtie');
    expect(html).toContain('Flower Crown');
    // Knit Beanie costs 6, Fancy Suit costs 20 -> still locked with 4 Churus
    expect(html).toContain('🍬 6 · need 2');
    expect(html).toContain('🍬 20 · need 16');
    // Secret Chef Hat stays hidden when unowned
    expect(html).not.toContain('Chef Hat');
  });

  it('shows Oli trying on an affordable previewed accessory with Room and Buy actions', () => {
    setClosetPreview('bowtie', 4);
    const html = renderToStaticMarkup(
      <ClosetDrawer churuStash={4} onBuy={vi.fn(() => true)} onClose={vi.fn()} />,
    );

    expect(html).toContain('Trying on');
    expect(html).toContain('Buy 🍬 2');
    expect(html).toContain('View Red Bowtie in room');
    // Red Bowtie SVG fill (#dc3545) is rendered inside Oli's try-on CatAvatar too
    expect(html.split('#dc3545').length - 1).toBeGreaterThan(2);
  });

  it('refuses to preview locked items that cost more Churus than the player has', () => {
    setClosetPreview('suit', 4);
    const html = renderToStaticMarkup(
      <ClosetDrawer churuStash={4} onBuy={vi.fn(() => true)} onClose={vi.fn()} />,
    );

    expect(html).not.toContain('Trying on');
    expect(html).not.toContain('Buy 🍬 20');
    expect(html).toContain('🍬 20 · need 16');
  });
});
