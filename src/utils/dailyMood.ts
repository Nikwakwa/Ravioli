import { isBalconySpot, type CatSpot, type LifeStage } from '../types';
import { isStageAtLeast } from './lifeStage';

export type DailyMoodId =
  | 'cuddly'
  | 'snack_hunter'
  | 'playful'
  | 'sleepy_loaf'
  | 'bird_watcher'
  | 'curious';

export const DAILY_MOOD_JOY_BONUS = 4;
/** Cooldown on the Sleepy Loaf nap-tuck bonus so toggling Nap/Wake cannot farm Joy. */
export const SLEEP_MOOD_BONUS_COOLDOWN_MS = 5 * 60_000;

export interface DailyMoodDef {
  id: DailyMoodId;
  label: string;
  emoji: string;
  /** Compact 2–3 word hint for the HUD strip (fits 320px phones cleanly). */
  shortTip: string;
  /** Full 1-line explanation shown when tapping the Daily Mood strip. */
  toastTip: string;
  /** Earliest life stage eligible to roll this mood (defaults to 'newborn'). */
  minStage?: LifeStage;
  /** Expressive cat speech bubbles reflecting today's mood. */
  thoughtLines: readonly string[];
}

export const DAILY_MOODS: readonly DailyMoodDef[] = [
  {
    id: 'cuddly',
    label: 'Extra Cuddly',
    emoji: '🥰',
    shortTip: 'Pets & brush',
    toastTip: '🥰 Extra Cuddly today — petting & brushing give +4 Joy!',
    thoughtLines: [
      'Extra cuddly today — don’t stop! 🥰',
      'Velcro-cat mode: staying right by you~ 🧡',
      'Purring twice as loud today! ✨',
      'Today’s agenda: 100% cuddles! 🐾',
    ],
  },
  {
    id: 'snack_hunter',
    label: 'Snack Hunter',
    emoji: '🍗',
    shortTip: 'Meals & treats',
    toastTip: '🍗 Snack Hunter today — meals & treats give +4 Joy!',
    thoughtLines: [
      'Sniff sniff… is it snack o’clock yet? 🍗',
      'My inner food critic is wide awake! 😋',
      'Thinking about treats with eyes wide open~ 🍬',
      'Kitchen patrol reporting for duty! 🐾',
    ],
  },
  {
    id: 'playful',
    label: 'Playful Pouncer',
    emoji: '⚡',
    shortTip: 'Play & zoomies',
    toastTip: '⚡ Playful Pouncer today — minigames & surprises give +4 Joy!',
    thoughtLines: [
      'Wiggling my paws — let’s play! ⚡',
      'Pupils dilated: pounce mode ready! 👀',
      'Extra bounce in my paws today! 🐾',
      'Watch out, toys — Oli’s on the hunt! ✨',
    ],
  },
  {
    id: 'sleepy_loaf',
    label: 'Sleepy Loaf',
    emoji: '🍞',
    shortTip: 'Naps & dreams',
    toastTip: '🍞 Sleepy Loaf today — naps, dream bubbles & sofa pets give +4 Joy!',
    thoughtLines: [
      '10/10 loaf form today — paws tucked~ 🍞',
      'Saving up energy for top-tier naps… 😴',
      'Extra soft, extra round, extra cozy~ 🧡',
      'Sofa cushion gravity is extra strong today! 🛋️',
    ],
  },
  {
    id: 'bird_watcher',
    label: 'Bird Watcher',
    emoji: '🕊️',
    shortTip: 'Balcony & birds',
    toastTip: '🕊️ Bird Watcher today — balcony visitors & window/balcony pets give +4 Joy!',
    minStage: 'kitten',
    thoughtLines: [
      'Ek-ek-ek! Did you see that pigeon?! 🕊️',
      'Cat TV has the best episodes today! 🪟',
      'Tail flicking at every bird outside~ 🌿',
      'Neighborhood watch is on high alert! 👀',
    ],
  },
  {
    id: 'curious',
    label: 'Curious Whiskers',
    emoji: '📦',
    shortTip: 'Box & puzzles',
    toastTip: '📦 Curious Whiskers today — Brain games, surprises & box pets give +4 Joy!',
    minStage: 'kitten',
    thoughtLines: [
      'What’s hiding in my cardboard box today? 📦',
      'Whiskers forward — investigating everything! 🔍',
      'Cardboard fortress inspection in progress~ 🐾',
      'Big brain orange cat thoughts today! ✨',
    ],
  },
];

export function dailyMoodById(id: DailyMoodId): DailyMoodDef {
  return DAILY_MOODS.find((m) => m.id === id) ?? DAILY_MOODS[0];
}

/** Returns the Daily Moods eligible for Oli's current life stage. */
export function getEligibleDailyMoods(lifeStage: LifeStage = 'adult'): DailyMoodDef[] {
  return DAILY_MOODS.filter((m) => !m.minStage || isStageAtLeast(lifeStage, m.minStage));
}

/** Integer index of the local calendar day (increments by +1 every midnight, DST-safe). */
export function localCalendarDayIndex(nowMs: number): number {
  const d = new Date(nowMs);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

/** Fast deterministic 32-bit PRNG (Mulberry32) for shuffling mood cycles. */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Raw deterministic Fisher-Yates permutation of `0..length-1` for a given cycle index. */
function rawCyclePermutation(length: number, cycleIdx: number): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  const rand = mulberry32(Math.imul(cycleIdx, 2654435761) ^ Math.imul(length, 2246822519));
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Picks Oli's Daily Mood for the given timestamp and life stage.
 * - Stable for the entire local calendar day.
 * - Cycles evenly through all stage-eligible moods.
 * - Guarantees no two consecutive calendar days ever repeat the same mood.
 */
export function getDailyMood(nowMs: number = Date.now(), lifeStage: LifeStage = 'adult'): DailyMoodDef {
  const pool = getEligibleDailyMoods(lifeStage);
  const n = pool.length;
  if (n <= 1) return pool[0] ?? DAILY_MOODS[0];

  const dayIdx = localCalendarDayIndex(nowMs);
  const cycleIdx = Math.floor(dayIdx / n);
  const posInCycle = ((dayIdx % n) + n) % n;

  const perm = rawCyclePermutation(n, cycleIdx);
  // Because n >= 4, swapping [0] and [1] never changes [n - 1], so checking the
  // previous cycle's raw last item guarantees zero back-to-back repeats in O(1).
  if (n >= 3) {
    const prevPerm = rawCyclePermutation(n, cycleIdx - 1);
    if (perm[0] === prevPerm[n - 1]) {
      const tmp = perm[0];
      perm[0] = perm[1];
      perm[1] = tmp;
    }
  }

  return pool[perm[posInCycle]];
}

/** True when executing a dock care action matches Oli's Daily Mood. */
export function doesCareActionMatchMood(
  moodId: DailyMoodId,
  action: { id: string; category: string; playGroup?: string },
): boolean {
  switch (moodId) {
    case 'cuddly':
      return action.id === 'brush';
    case 'snack_hunter':
      return action.category === 'feed';
    case 'playful':
      return action.category === 'play';
    case 'curious':
      return action.category === 'play' && action.playGroup === 'brain';
    case 'sleepy_loaf':
    case 'bird_watcher':
      return false;
  }
}

/** True when petting Oli (while awake & off cooldown) matches his Daily Mood. */
export function doesPetMatchMood(moodId: DailyMoodId, spot: CatSpot): boolean {
  switch (moodId) {
    case 'cuddly':
      return true;
    case 'sleepy_loaf':
      return spot === 'sofa_bed';
    case 'bird_watcher':
      return spot === 'window' || isBalconySpot(spot);
    case 'curious':
      return spot === 'box';
    case 'snack_hunter':
    case 'playful':
      return false;
  }
}

/** True when pouncing on a balcony visitor matches Oli's Daily Mood. */
export function doesVisitorMatchMood(moodId: DailyMoodId): boolean {
  return moodId === 'bird_watcher';
}

/** True when catching a Surprise Cat Moment matches Oli's Daily Mood. */
export function doesSurpriseMatchMood(moodId: DailyMoodId): boolean {
  return moodId === 'playful' || moodId === 'curious';
}

/** True when tucking Oli in for a nap matches his Daily Mood. */
export function doesNapMatchMood(moodId: DailyMoodId): boolean {
  return moodId === 'sleepy_loaf';
}

/** True when popping a Nap Dream Bubble matches Oli's Daily Mood. */
export function doesDreamMatchMood(moodId: DailyMoodId): boolean {
  return moodId === 'sleepy_loaf';
}

/** True when a candidate craving/whim fits Oli's Daily Mood (used to give 2× weight). */
export function doesWhimMatchMood(moodId: DailyMoodId, actionId: string): boolean {
  switch (moodId) {
    case 'cuddly':
      return actionId === 'chin_scratch' || actionId === 'brush';
    case 'snack_hunter':
      return (
        actionId === 'kitten_milk' ||
        actionId === 'wet_food' ||
        actionId === 'quail_egg' ||
        actionId === 'chicken_heart'
      );
    case 'playful':
      return (
        actionId === 'peek_a_boo' ||
        actionId === 'feather_wand' ||
        actionId === 'tail_chase' ||
        actionId === 'laser_pointer'
      );
    case 'sleepy_loaf':
      return actionId === 'chin_scratch';
    case 'bird_watcher':
      return actionId === 'feather_wand' || actionId === 'chin_scratch';
    case 'curious':
      return (
        actionId === 'box_shuffle' ||
        actionId === 'paw_pattern' ||
        actionId === 'snack_match' ||
        actionId === 'cat_trivia'
      );
  }
}

/** Picks one of today's mood-flavored thought lines for Oli's speech bubble. */
export function pickDailyMoodThought(moodId: DailyMoodId, index: number): string {
  const lines = dailyMoodById(moodId).thoughtLines;
  return lines[Math.abs(Math.floor(index)) % lines.length];
}
