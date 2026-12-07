import type { CatAnimation, LifeStage } from '../types';
import { isStageAtLeast, isStageAtMost } from './lifeStage';
import type { SoundName } from './sound';

export type DreamReactionKind = 'paw_twitch' | 'sleep_purr';

export interface NapDreamDef {
  id: string;
  emoji: string;
  accentEmoji: string;
  /** Short 2–4 word caption shown inside the floating dream cloud. */
  label: string;
  reactionKind: DreamReactionKind;
  /** Cute sleepy murmur shown above Oli when the player taps this dream bubble. */
  reactionLine: string;
  /** Earliest life stage at which Oli dreams of this (defaults to 'newborn'). */
  minStage?: LifeStage;
  /** Latest life stage at which Oli dreams of this (e.g. warm kitten milk bottle). */
  maxStage?: LifeStage;
}

export interface ActiveNapDream {
  instanceId: string;
  dream: NapDreamDef;
  spawnedAt: number;
  expiresAt: number;
}

export const DREAM_ACTION_ID = 'nap_dream';
export const DREAM_JOY_BOOST = 3;
/** Soft anti-spam cooldown on dream Joy rewards. */
export const DREAM_REWARD_COOLDOWN_MS = 10_000;

/** First dream floats up shortly after a nap starts (or when opening the app while Oli naps). */
export const DREAM_INITIAL_MIN_MS = 3_500;
export const DREAM_INITIAL_MAX_MS = 6_000;
/** Subsequent dreams drift up at a calm, unhurried pace while watching him sleep. */
export const DREAM_GAP_MIN_MS = 22_000;
export const DREAM_GAP_MAX_MS = 34_000;
/** How long an untapped dream cloud floats peacefully before drifting away. */
export const DREAM_STAY_MS = 18_000;

export const NAP_DREAMS: readonly NapDreamDef[] = [
  {
    id: 'warm_milk_cloud',
    emoji: '🍼',
    accentEmoji: '☁️',
    label: 'Warm milk clouds',
    reactionKind: 'sleep_purr',
    reactionLine: 'Tiny sleepy suckling purrs… 🍼',
    maxStage: 'kitten',
  },
  {
    id: 'giant_pigeon',
    emoji: '🕊️',
    accentEmoji: '🐾',
    label: 'Chasing a giant pigeon',
    reactionKind: 'paw_twitch',
    reactionLine: '*ek-ek-ek…* tiny paws twitching! 🕊️',
    minStage: 'kitten',
  },
  {
    id: 'churu_river',
    emoji: '🍬',
    accentEmoji: '✨',
    label: 'Swimming in Churu',
    reactionKind: 'sleep_purr',
    reactionLine: '*mlem mlem…* sleepy Churu purrs~ 🍬',
    minStage: 'kitten',
  },
  {
    id: 'box_castle',
    emoji: '📦',
    accentEmoji: '👑',
    label: 'Mountain of boxes',
    reactionKind: 'sleep_purr',
    reactionLine: 'Zzz… king of cardboard castle… 📦',
  },
  {
    id: 'catching_red_dot',
    emoji: '🔴',
    accentEmoji: '⚡',
    label: 'Catching the red dot',
    reactionKind: 'paw_twitch',
    reactionLine: 'Paws kicking — he caught it! 🔴',
    minStage: 'kitten',
  },
  {
    id: 'quail_egg_feast',
    emoji: '🥚',
    accentEmoji: '😋',
    label: 'Raining quail eggs',
    reactionKind: 'sleep_purr',
    reactionLine: 'Happy whisker twitches… *nom nom* 🥚',
    minStage: 'teen',
  },
  {
    id: 'endless_sunbeam',
    emoji: '☀️',
    accentEmoji: '🧡',
    label: 'Endless warm sunbeam',
    reactionKind: 'sleep_purr',
    reactionLine: 'Soaking up dreamland sunshine… ☀️',
  },
  {
    id: 'butterfly_chase',
    emoji: '🦋',
    accentEmoji: '🌿',
    label: 'Leaping at butterflies',
    reactionKind: 'paw_twitch',
    reactionLine: 'Little bunny-kick twitch in his sleep! 🦋',
  },
  {
    id: 'salmon_buffet',
    emoji: '🐟',
    accentEmoji: '✨',
    label: 'Salmon buffet',
    reactionKind: 'sleep_purr',
    reactionLine: '*sniff sniff…* sleepy lip smacks~ 🐟',
    minStage: 'kitten',
  },
  {
    id: 'feather_sky',
    emoji: '🪶',
    accentEmoji: '🌟',
    label: 'Flying feather wands',
    reactionKind: 'paw_twitch',
    reactionLine: 'Sleepy paw swipe at the air! 🪶',
  },
  {
    id: 'chin_rub_heaven',
    emoji: '🐾',
    accentEmoji: '💖',
    label: 'Endless chin rubs',
    reactionKind: 'sleep_purr',
    reactionLine: 'Deep rumbling sleep purrs… 🧡',
  },
  {
    id: 'ravioli_feast',
    emoji: '🥟',
    accentEmoji: '👨‍🍳',
    label: 'Warm pillowy ravioli',
    reactionKind: 'sleep_purr',
    reactionLine: 'Zzz… cozy little pasta dreams… 🥟',
  },
];

/** Returns all dreams appropriate for Oli's current life stage. */
export function getEligibleDreams(lifeStage: LifeStage = 'adult'): NapDreamDef[] {
  return NAP_DREAMS.filter((d) => {
    if (d.minStage && !isStageAtLeast(lifeStage, d.minStage)) return false;
    if (d.maxStage && !isStageAtMost(lifeStage, d.maxStage)) return false;
    return true;
  });
}

/** Computes how long to wait before floating up the next dream bubble. */
export function nextDreamDelayMs(isFirstInSession: boolean, rand: number = Math.random()): number {
  const r = Math.min(0.999999, Math.max(0, rand));
  if (isFirstInSession) {
    return Math.round(DREAM_INITIAL_MIN_MS + r * (DREAM_INITIAL_MAX_MS - DREAM_INITIAL_MIN_MS));
  }
  return Math.round(DREAM_GAP_MIN_MS + r * (DREAM_GAP_MAX_MS - DREAM_GAP_MIN_MS));
}

/** Picks a random stage-appropriate dream, avoiding repeating the previous dream back-to-back. */
export function createNapDream(
  lifeStage: LifeStage = 'adult',
  nowMs: number = Date.now(),
  prevDreamId: string | null = null,
  rand: number = Math.random(),
): ActiveNapDream {
  const r = Math.min(0.999999, Math.max(0, rand));
  const eligible = getEligibleDreams(lifeStage);
  const pool = prevDreamId && eligible.length > 1 ? eligible.filter((d) => d.id !== prevDreamId) : eligible;
  const dream = pool[Math.floor(r * pool.length)] ?? eligible[0] ?? NAP_DREAMS[3];

  return {
    instanceId: `dream-${dream.id}-${nowMs}-${Math.floor(r * 10_000)}`,
    dream,
    spawnedAt: nowMs,
    expiresAt: nowMs + DREAM_STAY_MS,
  };
}

export interface DreamTapFeedback {
  animation: CatAnimation;
  sound: SoundName;
  haptic: number | number[];
  log: (catName: string) => string;
}

export function getDreamTapFeedback(dream: NapDreamDef): DreamTapFeedback {
  if (dream.reactionKind === 'paw_twitch') {
    return {
      animation: 'dream_twitch',
      sound: 'dream_twitch',
      haptic: [14, 24, 14, 24],
      log: (cat) => `${cat}’s paws twitched in a sweet nap dream!`,
    };
  }
  return {
    animation: 'dream_purr',
    sound: 'dream_purr',
    haptic: [20, 30, 20],
    log: (cat) => `${cat} purred softly in his sleep!`,
  };
}
