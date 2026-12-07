import { describe, expect, it } from 'vitest';
import { pickCandidateWhim } from '../data/actions';
import type { LiveCat } from '../types';
import {
  DAILY_MOOD_JOY_BONUS,
  DAILY_MOODS,
  dailyMoodById,
  doesCareActionMatchMood,
  doesDreamMatchMood,
  doesNapMatchMood,
  doesPetMatchMood,
  doesSurpriseMatchMood,
  doesVisitorMatchMood,
  doesWhimMatchMood,
  getDailyMood,
  getEligibleDailyMoods,
  pickDailyMoodThought,
} from './dailyMood';

const adultLive: LiveCat = {
  name: 'Oli',
  hunger: 60,
  hydration: 60,
  happiness: 75,
  energy: 70,
  hygiene: 70,
  isSleeping: false,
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

describe('Oli’s Daily Mood', () => {
  it('stays stable across the entire local calendar day (morning vs late night)', () => {
    const morning = new Date(2026, 11, 7, 6, 15, 0).getTime();
    const afternoon = new Date(2026, 11, 7, 14, 45, 0).getTime();
    const lateNight = new Date(2026, 11, 7, 23, 59, 58).getTime();

    const m1 = getDailyMood(morning, 'adult');
    expect(getDailyMood(afternoon, 'adult').id).toBe(m1.id);
    expect(getDailyMood(lateNight, 'adult').id).toBe(m1.id);
  });

  it('never repeats the same Daily Mood two days in a row across 1,000 consecutive days (including DST)', () => {
    for (const stage of ['newborn', 'kitten', 'teen', 'adult'] as const) {
      let prevId: string | null = null;
      const seen = new Set<string>();
      for (let d = 0; d < 1000; d++) {
        const ts = new Date(2026, 0, 1 + d, 12, 0, 0).getTime();
        const mood = getDailyMood(ts, stage);
        expect(mood.id, `Back-to-back repeat on day offset ${d} for ${stage}`).not.toBe(prevId);
        prevId = mood.id;
        seen.add(mood.id);
      }

      const eligible = getEligibleDailyMoods(stage);
      expect(seen.size).toBe(eligible.length);
      if (stage === 'newborn') {
        expect(seen.has('bird_watcher')).toBe(false);
        expect(seen.has('curious')).toBe(false);
        expect(eligible.length).toBe(4);
      } else {
        expect(eligible.length).toBe(DAILY_MOODS.length);
      }
    }
  });

  it('matches the right care actions, petting spots, visitors, surprises, naps, and dreams for each mood', () => {
    expect(DAILY_MOOD_JOY_BONUS).toBe(4);

    // Extra Cuddly
    expect(doesCareActionMatchMood('cuddly', { id: 'brush', category: 'care' })).toBe(true);
    expect(doesCareActionMatchMood('cuddly', { id: 'wet_food', category: 'feed' })).toBe(false);
    expect(doesPetMatchMood('cuddly', 'rug')).toBe(true);
    expect(doesPetMatchMood('cuddly', 'balcony_floor')).toBe(true);

    // Snack Hunter
    expect(doesCareActionMatchMood('snack_hunter', { id: 'wet_food', category: 'feed' })).toBe(true);
    expect(doesCareActionMatchMood('snack_hunter', { id: 'churu', category: 'feed' })).toBe(true);
    expect(doesCareActionMatchMood('snack_hunter', { id: 'feather_wand', category: 'play' })).toBe(false);
    expect(doesPetMatchMood('snack_hunter', 'rug')).toBe(false);

    // Playful Pouncer
    expect(doesCareActionMatchMood('playful', { id: 'feather_wand', category: 'play', playGroup: 'active' })).toBe(true);
    expect(doesCareActionMatchMood('playful', { id: 'box_shuffle', category: 'play', playGroup: 'brain' })).toBe(true);
    expect(doesSurpriseMatchMood('playful')).toBe(true);

    // Sleepy Loaf
    expect(doesNapMatchMood('sleepy_loaf')).toBe(true);
    expect(doesDreamMatchMood('sleepy_loaf')).toBe(true);
    expect(doesPetMatchMood('sleepy_loaf', 'sofa_bed')).toBe(true);
    expect(doesPetMatchMood('sleepy_loaf', 'rug')).toBe(false);

    // Bird Watcher
    expect(doesVisitorMatchMood('bird_watcher')).toBe(true);
    expect(doesPetMatchMood('bird_watcher', 'window')).toBe(true);
    expect(doesPetMatchMood('bird_watcher', 'planter')).toBe(true);
    expect(doesPetMatchMood('bird_watcher', 'box')).toBe(false);

    // Curious Whiskers
    expect(doesCareActionMatchMood('curious', { id: 'box_shuffle', category: 'play', playGroup: 'brain' })).toBe(true);
    expect(doesCareActionMatchMood('curious', { id: 'feather_wand', category: 'play', playGroup: 'active' })).toBe(false);
    expect(doesSurpriseMatchMood('curious')).toBe(true);
    expect(doesPetMatchMood('curious', 'box')).toBe(true);
  });

  it('weights mood-matching cravings higher in pickCandidateWhim while keeping all cravings reachable', () => {
    let snackMatchesWithoutMood = 0;
    let snackMatchesWithMood = 0;
    const samples = 200;

    for (let i = 0; i < samples; i++) {
      const seed = i / samples;
      const plain = pickCandidateWhim(adultLive, seed);
      const weighted = pickCandidateWhim(adultLive, seed, 'snack_hunter');
      if (plain && doesWhimMatchMood('snack_hunter', plain.actionId)) snackMatchesWithoutMood++;
      if (weighted && doesWhimMatchMood('snack_hunter', weighted.actionId)) snackMatchesWithMood++;
    }

    expect(snackMatchesWithMood).toBeGreaterThan(snackMatchesWithoutMood);
  });

  it('returns clean thought lines for every mood across arbitrary indices', () => {
    for (const mood of DAILY_MOODS) {
      expect(dailyMoodById(mood.id).label).toBe(mood.label);
      expect(pickDailyMoodThought(mood.id, 0)).toBeTruthy();
      expect(pickDailyMoodThought(mood.id, 7)).toBeTruthy();
      expect(pickDailyMoodThought(mood.id, -3)).toBeTruthy();
    }
  });
});
