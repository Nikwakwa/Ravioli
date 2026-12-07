import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { LiveCat } from '../types';
import { dailyMoodById } from '../utils/dailyMood';
import { createNapDream } from '../utils/napDreams';
import { CatAvatar } from './CatAvatar';
import { DreamBubble } from './DreamBubble';
import { FloatingEffects } from './FloatingEffects';
import { StatusHUD } from './StatusHUD';

const mockLive: LiveCat = {
  name: 'Oli',
  hunger: 80,
  hydration: 85,
  energy: 55,
  happiness: 75,
  hygiene: 95,
  isSleeping: true,
  isCalm: false,
  wokeNaturally: false,
  isPaused: false,
  isDeceased: false,
  livesLeft: 9,
  lifeStage: 'adult',
  growthHours: 432,
  stageProgress: 1,
  nextStage: null,
  hoursToNextStage: 0,
  isGrowingNow: false,
};

describe('DreamBubble component', () => {
  it('renders nothing when no dream is active', () => {
    const html = renderToString(<DreamBubble dream={null} onPop={vi.fn()} />);
    expect(html).toBe('');
  });

  it('renders dream cloud caption, emojis, and +3 Joy on normal days, or +7 Joy on Sleepy Loaf days', () => {
    const active = createNapDream('adult', 1000, null, 0.1);

    const normalHtml = renderToString(
      <DreamBubble
        dream={active}
        onPop={vi.fn()}
        targetPos={{ x: 294, y: 200 }}
        containerWidth={375}
      />,
    );
    expect(normalHtml).toContain('data-testid="nap-dream-bubble"');
    expect(normalHtml).toContain(active.dream.label);
    expect(normalHtml).toContain('+3 Joy');

    const loafHtml = renderToString(
      <DreamBubble
        dream={active}
        onPop={vi.fn()}
        targetPos={{ x: 294, y: 200 }}
        containerWidth={375}
        bonusMoodActive={true}
      />,
    );
    expect(loafHtml).toContain('Sleepy Loaf');
    expect(loafHtml).toContain('+7 Joy');
  });

  it('clamps horizontal bubble position safely inside narrow 320px phone screens', () => {
    const active = createNapDream('adult', 1000, null, 0.2);
    // Oli on sofa_bed sits near the right edge (x = 305 on a 320px screen)
    const html = renderToString(
      <DreamBubble
        dream={active}
        onPop={vi.fn()}
        targetPos={{ x: 305, y: 180 }}
        containerWidth={320}
      />,
    );
    // HALF_BUBBLE (104) + EDGE (8) -> max left = 320 - 112 = 208px (never 305px!)
    expect(html).toContain('left:208px');
  });
});

describe('CatAvatar sleep dream animations', () => {
  it('renders paw-twitch motion lines on dream_twitch while keeping Oli peacefully asleep', () => {
    const html = renderToString(
      <CatAvatar mood="sleeping" animation="dream_twitch" animationKey={1} />,
    );
    expect(html).toContain('data-testid="dream-twitch-lines"');
    // Closed eyes never render open iris clipPaths
    expect(html).not.toContain('-eye-l');
  });

  it('renders soft sleep purr waves on dream_purr while keeping Oli peacefully asleep', () => {
    const html = renderToString(
      <CatAvatar mood="sleeping" animation="dream_purr" animationKey={2} />,
    );
    expect(html).toContain('data-testid="dream-purr-waves"');
    expect(html).not.toContain('-eye-l');
  });
});

describe('StatusHUD Daily Mood strip & FloatingEffects dream murmurs', () => {
  it('renders today’s Daily Mood and +4 Joy hint in StatusHUD, and hides it when deceased', () => {
    const cuddly = dailyMoodById('cuddly');
    const html = renderToString(
      <StatusHUD
        live={{ ...mockLive, isSleeping: false }}
        mood="happy"
        dailyMood={cuddly}
        onTapDailyMood={vi.fn()}
        onOpenMenu={vi.fn()}
      />,
    );
    expect(html).toContain('data-testid="daily-mood-strip"');
    expect(html).toContain('Extra Cuddly');
    expect(html).toContain('Pets &amp; brush +4 Joy');

    const deceasedHtml = renderToString(
      <StatusHUD
        live={{ ...mockLive, isSleeping: false, isDeceased: true }}
        mood="deceased"
        dailyMood={cuddly}
        onOpenMenu={vi.fn()}
      />,
    );
    expect(deceasedHtml).not.toContain('data-testid="daily-mood-strip"');
  });

  it('renders sleepy dream murmurs and Daily Mood thought bubbles clamped inside mobile bounds', () => {
    const dreamHtml = renderToString(
      <FloatingEffects
        event={null}
        tapHeartKey={0}
        mood="sleeping"
        dreamThought={{ key: 1, text: '*ek-ek-ek…* tiny paws twitching! 🕊️' }}
        targetPos={{ x: 310, y: 180 }}
        containerWidth={360}
      />,
    );
    expect(dreamHtml).toContain('tiny paws twitching!');
    // Clamped to 360 - (122 + 8) = 230px
    expect(dreamHtml).toContain('left:230px');

    const moodThoughtHtml = renderToString(
      <FloatingEffects
        event={null}
        tapHeartKey={1}
        mood="happy"
        dailyMoodId="snack_hunter"
        spot="rug"
        targetPos={{ x: 180, y: 200 }}
        containerWidth={375}
      />,
    );
    expect(moodThoughtHtml).toContain('snack o’clock');
  });
});
