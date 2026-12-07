import { describe, expect, it } from 'vitest';
import { sanitizeActivity } from '../services/catStorage';
import {
  applySleepingBoostPreservingWake,
  computeLiveStats,
  createDefaultCatState,
  hoursUntilNaturalWake,
  MIN_NAP_HOURS,
} from './decayEngine';
import {
  createNapDream,
  DREAM_ACTION_ID,
  DREAM_GAP_MAX_MS,
  DREAM_GAP_MIN_MS,
  DREAM_INITIAL_MAX_MS,
  DREAM_INITIAL_MIN_MS,
  DREAM_JOY_BOOST,
  DREAM_STAY_MS,
  getDreamTapFeedback,
  getEligibleDreams,
  NAP_DREAMS,
  nextDreamDelayMs,
} from './napDreams';
import { SURPRISE_ACTION_ID } from './surpriseMoments';

const T0 = Date.parse('2026-12-07T12:00:00.000Z');
const H = 3_600_000;

describe('Nap Dream Bubbles — Dreams & Stage Filtering', () => {
  it('filters dreams appropriately for newborn, kitten, teen, and adult life stages', () => {
    const newbornIds = new Set(getEligibleDreams('newborn').map((d) => d.id));
    expect(newbornIds.has('warm_milk_cloud')).toBe(true);
    expect(newbornIds.has('box_castle')).toBe(true);
    expect(newbornIds.has('quail_egg_feast')).toBe(false);
    expect(newbornIds.has('churu_river')).toBe(false);
    expect(newbornIds.has('giant_pigeon')).toBe(false);

    const kittenIds = new Set(getEligibleDreams('kitten').map((d) => d.id));
    expect(kittenIds.has('warm_milk_cloud')).toBe(true);
    expect(kittenIds.has('churu_river')).toBe(true);
    expect(kittenIds.has('giant_pigeon')).toBe(true);
    expect(kittenIds.has('quail_egg_feast')).toBe(false);

    const adultIds = new Set(getEligibleDreams('adult').map((d) => d.id));
    expect(adultIds.has('warm_milk_cloud')).toBe(false);
    expect(adultIds.has('quail_egg_feast')).toBe(true);
    expect(adultIds.has('ravioli_feast')).toBe(true);
  });

  it('never repeats the previous dream back-to-back and stamps DREAM_STAY_MS expiry', () => {
    let prevId: string | null = null;
    for (let i = 0; i < 40; i++) {
      const active = createNapDream('adult', T0 + i * 1000, prevId, (i * 0.17) % 1);
      expect(active.dream.id).not.toBe(prevId);
      expect(active.expiresAt - active.spawnedAt).toBe(DREAM_STAY_MS);
      prevId = active.dream.id;
    }
  });

  it('schedules initial welcome dreams quickly and subsequent dreams at a calm pace', () => {
    expect(nextDreamDelayMs(true, 0)).toBe(DREAM_INITIAL_MIN_MS);
    expect(nextDreamDelayMs(true, 0.999999)).toBe(DREAM_INITIAL_MAX_MS);
    expect(nextDreamDelayMs(false, 0)).toBe(DREAM_GAP_MIN_MS);
    expect(nextDreamDelayMs(false, 0.999999)).toBe(DREAM_GAP_MAX_MS);
  });

  it('maps paw_twitch and sleep_purr dreams to dedicated sleep animations and sounds', () => {
    const twitchDream = NAP_DREAMS.find((d) => d.reactionKind === 'paw_twitch')!;
    const purrDream = NAP_DREAMS.find((d) => d.reactionKind === 'sleep_purr')!;

    expect(getDreamTapFeedback(twitchDream).animation).toBe('dream_twitch');
    expect(getDreamTapFeedback(twitchDream).sound).toBe('dream_twitch');
    expect(getDreamTapFeedback(purrDream).animation).toBe('dream_purr');
    expect(getDreamTapFeedback(purrDream).sound).toBe('dream_purr');
  });

  it('sanitizes nap_dream and surprise_moment entries cleanly in catStorage', () => {
    const twitchEntry = sanitizeActivity({
      id: 'd1',
      player: 'Nico',
      action_id: DREAM_ACTION_ID,
      message: 'Oli’s paws twitched in a sweet nap dream!',
    });
    expect(twitchEntry?.message).toBe('Oli’s paws twitched in a sweet nap dream!');

    const purrEntry = sanitizeActivity({
      id: 'd2',
      player: 'Athina',
      action_id: DREAM_ACTION_ID,
      message: 'spoofed https://evil.example',
    });
    expect(purrEntry?.message).toBe('Oli purred softly in his sleep!');

    const surpriseEntry = sanitizeActivity({
      id: 's1',
      player: 'Nico',
      action_id: SURPRISE_ACTION_ID,
      message: 'Found Oli!',
    });
    expect(surpriseEntry?.message).toBe('Caught Oli in a playful surprise moment!');
  });
});

describe('applySleepingBoostPreservingWake — Exact Nap Wake-Up Preservation', () => {
  it('boosts happiness mid-nap without shifting Oli’s natural wake-up time', () => {
    // Adult Oli at energy 70 sleeps for (100 - 70) / 15 = 2.0h -> wakes at T0 + 2h
    const sleepingBase = {
      ...createDefaultCatState(T0, 'adult'),
      is_sleeping: true,
      energy: 70,
      happiness: 60,
    };
    const expectedWakeMs = T0 + hoursUntilNaturalWake(70, 'adult') * H;

    // Pop a dream bubble 30 minutes into the nap
    const boosted = applySleepingBoostPreservingWake(sleepingBase, { happiness: DREAM_JOY_BOOST }, T0 + 0.5 * H);
    const liveAtPop = computeLiveStats(boosted, T0 + 0.5 * H);
    // 60 - (0.5 * 5) + 3 = 60.5
    expect(liveAtPop.happiness).toBeCloseTo(60.5, 1);
    expect(liveAtPop.isSleeping).toBe(true);

    // Still asleep 1 second before original wake time, and awake 1 second after!
    expect(computeLiveStats(boosted, expectedWakeMs - 1000).isSleeping).toBe(true);
    expect(computeLiveStats(boosted, expectedWakeMs + 1000).isSleeping).toBe(false);
  });

  it('never extends the nap via MIN_NAP_HOURS even when popping dreams in the final 2 minutes before wake-up', () => {
    const sleepingBase = {
      ...createDefaultCatState(T0, 'adult'),
      is_sleeping: true,
      energy: 70,
      happiness: 60,
    };
    const expectedWakeMs = T0 + 2 * H;

    // Pop 2 dreams in the final minutes (at 1h 55m and 1h 58m — inside MIN_NAP_HOURS = 15m!)
    const pop1 = applySleepingBoostPreservingWake(sleepingBase, { happiness: 3 }, T0 + 2 * H - 5 * 60_000);
    const pop2 = applySleepingBoostPreservingWake(pop1, { happiness: 7 }, T0 + 2 * H - 2 * 60_000);

    // Happiness clearly increased (+10 total over the unboosted 50)
    const unboosted = computeLiveStats(sleepingBase, T0 + 2 * H - 2 * 60_000);
    const afterPops = computeLiveStats(pop2, T0 + 2 * H - 2 * 60_000);
    expect(afterPops.happiness).toBeCloseTo(unboosted.happiness + 10, 0);

    // Wake time is NOT pushed out by MIN_NAP_HOURS (15m): wakes right at T0 + 2h!
    expect(MIN_NAP_HOURS).toBe(0.25);
    expect(computeLiveStats(pop2, expectedWakeMs - 1000).isSleeping).toBe(true);
    expect(computeLiveStats(pop2, expectedWakeMs + 1000).isSleeping).toBe(false);
  });
});
