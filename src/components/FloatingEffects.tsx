import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { STAT_META, type ParticleKind } from '../data/actions';
import type { GameEvent } from '../hooks/useCatGame';
import { STAT_KEYS, type CatSpot, type LifeStage, type Mood, type PetZone } from '../types';
import { pickDailyMoodThought, type DailyMoodId } from '../utils/dailyMood';
import { pickPetZoneLine } from '../utils/petZones';
import { STAT_ICONS } from './statIcons';

const NEWBORN_PET_LINES = [
  'Tiny sleepy mew… 🍼',
  'Warm cuddles please~ 🧡',
  'Little shaky kitten purr… ✨',
  'Making tiny biscuits! 🐾',
];

const PET_LINES: Record<Mood, string[]> = {
  sleeping: ['Zzz… dreaming of a Churu tube…', 'Purr… five more minutes… 😴', 'Soft sleepy purrs… 🌙'],
  relaxed: ['So cozy right now… ✨', 'Mmm… warm & zen~ 😌', 'Slow blink of love 🧡'],
  ecstatic: ['PURRRR!! Best humans ever! 😻', 'Churu-powered zoomies!! 🧡✨', 'Making biscuits on the rug! 🐾'],
  happy: ['Prrrr… right under the chin~ 🧡', 'Did someone say Churu?! 😺', 'Happy tail swishes! ✨'],
  content: ['Purrrr… 🧡', 'Little nose boop! 🐾', 'Soft ginger floof~ ✨'],
  hungry: ['Meow? Could I have a Churu tube? 🐾', 'Tiny tummy rumble… 🥺', 'Dreaming of Churu & quail eggs…'],
  thirsty: ['Mew… fountain splash please? 💧', 'Thirsty little ginger boy 💧'],
  tired: ['Biiiig stretch & yawn… 🥱', 'Ready for a cozy nap soon…'],
  sad: ['Needed that cuddle… 🧡', 'Purr… stay with me a bit? 🥺'],
  grubby: ['Brush my floof please? 🪮', 'A little messy today~'],
  deceased: ['Resting peacefully… 🕊️', 'Oli needs emergency vet care 💔'],
};

const SPOT_PET_LINES: Record<CatSpot, string[]> = {
  rug: ['Purrrr… 🧡', 'Little nose boop! 🐾', 'Soft ginger floof~ ✨', 'Right under the chin~ 😺'],
  sofa_bed: [
    'Zzz… curled up in my cozy bolster bed… 🛋️🧡',
    'Baking biscuits on the sofa cushion~ 🐾',
    'Soft sleepy purrs in the bolster bed… 🌙',
    'Warm & cozy ginger cinnamon roll~ ✨',
  ],
  box: [
    'If it fits, Oli sits! 📦✨',
    'Cardboard fortress: no dogs allowed! 🐾',
    'Playful swat from inside the box! 😼',
    'Best delivery ever: 100% ginger floof! 📦🧡',
  ],
  window: [
    'Chirp chirp! Watching the pigeons outside~ 🕊️✨',
    'Warm sunbeam nap on the windowsill ☀️',
    'Watching the clouds drift by… ☁️',
    'Cat TV is on: 10/10 entertainment! 🌿',
  ],
  planter: [
    'Watching the street from my cozy corner~ 👀🏘️',
    'Paws tucked, looking down at the street! 🐾',
    'Fresh balcony breeze in my whiskers! 🍃🧡',
    'Checking out everyone walking below~ 😺',
  ],
  bistro_chair: [
    'King of the sunny bistro table! 🪑😼',
    'Best café seat on the balcony~ ☕🧡',
    'Perched high for neighborhood watch! 👀✨',
    'Sunbathing on the wooden slats~ ☀️🐾',
  ],
  balcony_floor: [
    'Warm tiles on my exposed tummy~ ☀️🧡',
    'Rolling belly up in pure bliss! 🐾✨',
    'Belly rubs on the warm sunlit tiles~ 😻',
    'Wiggling and sunbathing! ☀️🐾',
  ],
};

const SPOT_BUBBLE_OFFSETS: Record<CatSpot, { left: string; bottom: string }> = {
  rug: { left: '50%', bottom: '232px' },
  sofa_bed: { left: '77%', bottom: '315px' },
  box: { left: '39%', bottom: '265px' },
  window: { left: '49%', bottom: '385px' },
  planter: { left: '33%', bottom: '335px' },
  bistro_chair: { left: '65%', bottom: '380px' },
  balcony_floor: { left: '35%', bottom: '280px' },
};

const COMFORTABLE_MOODS: ReadonlySet<Mood> = new Set(['ecstatic', 'happy', 'content', 'relaxed']);

/**
 * Renders floating "+35 Hunger" stat bubbles, tap-to-pet thought bubbles, dream murmurs,
 * and burst particles (hearts, water ripples, purr waves, calming mist, sparkles, crumbs) around Oli.
 */
export function FloatingEffects({
  event,
  tapHeartKey,
  mood,
  dailyMoodId,
  dreamThought,
  targetPos,
  containerWidth,
  spot = 'rug',
  lifeStage = 'adult',
  petZone,
}: {
  event: GameEvent | null;
  tapHeartKey: number;
  mood: Mood;
  dailyMoodId?: DailyMoodId;
  dreamThought?: { key: number; text: string } | null;
  targetPos?: { x: number; y: number };
  containerWidth?: number;
  spot?: CatSpot;
  lifeStage?: LifeStage;
  petZone?: PetZone;
}) {
  const [recentBursts, setRecentBursts] = useState<GameEvent[]>([]);
  const burstTimersRef = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const timers = burstTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!event) return;
    const key = event.key;
    setRecentBursts((prev) => {
      if (prev.some((b) => b.key === key)) return prev;
      return [...prev.slice(-3), event];
    });
    if (!burstTimersRef.current.has(key)) {
      const timerId = window.setTimeout(() => {
        burstTimersRef.current.delete(key);
        setRecentBursts((prev) => prev.filter((b) => b.key !== key));
      }, 2200);
      burstTimersRef.current.set(key, timerId);
    }
  }, [event]);

  const activeBursts: GameEvent[] =
    event && !recentBursts.some((b) => b.key === event.key)
      ? [...recentBursts.slice(-3), event]
      : recentBursts;

  const statBursts = activeBursts
    .map((ev) => ({
      key: ev.key,
      deltas: STAT_KEYS.flatMap((k) => {
        const d = ev.effect[k];
        return d ? [{ key: k, delta: d }] : [];
      }),
    }))
    .filter((b) => b.deltas.length > 0);

  const petLines =
    lifeStage === 'newborn' && mood !== 'sleeping' && mood !== 'deceased'
      ? NEWBORN_PET_LINES
      : (PET_LINES[mood] ?? PET_LINES.content);
  const spotLines = SPOT_PET_LINES[spot] ?? SPOT_PET_LINES.rug;
  const canUseDailyMoodThought = Boolean(dailyMoodId && COMFORTABLE_MOODS.has(mood));

  // Use distinct reaction lines for nose boops, back strokes & belly traps when awake;
  // chin rubs weave together Oli's mood lines, spot-specific lines, and today's Daily Mood lines.
  let petLine: string;
  if (petZone && petZone !== 'chin' && mood !== 'sleeping' && mood !== 'deceased') {
    petLine = pickPetZoneLine(petZone, tapHeartKey);
  } else if (canUseDailyMoodThought && dailyMoodId) {
    if (spot !== 'rug' && lifeStage !== 'newborn') {
      const mod = tapHeartKey % 3;
      petLine =
        mod === 1
          ? spotLines[Math.floor(tapHeartKey / 3) % spotLines.length]
          : mod === 2
            ? pickDailyMoodThought(dailyMoodId, Math.floor(tapHeartKey / 3))
            : petLines[Math.floor(tapHeartKey / 3) % petLines.length];
    } else {
      petLine =
        tapHeartKey % 2 === 1
          ? pickDailyMoodThought(dailyMoodId, Math.floor(tapHeartKey / 2))
          : petLines[Math.floor(tapHeartKey / 2) % petLines.length];
    }
  } else {
    petLine =
      tapHeartKey % 2 === 1 && spot !== 'rug' && lifeStage !== 'newborn'
        ? spotLines[Math.floor(tapHeartKey / 2) % spotLines.length]
        : petLines[tapHeartKey % petLines.length];
  }

  const pos = SPOT_BUBBLE_OFFSETS[spot];

  // Clamp thought & stat bubbles inside narrow phone screens so sofa_bed (right side) never clips.
  const HALF_THOUGHT = 122;
  const HALF_STAT = 56;
  const EDGE = 8;
  let thoughtX = targetPos?.x ?? 0;
  let statX = targetPos?.x ?? 0;
  if (targetPos && containerWidth && containerWidth > 0) {
    const minT = HALF_THOUGHT + EDGE;
    const maxT = containerWidth - HALF_THOUGHT - EDGE;
    thoughtX = minT <= maxT ? Math.min(maxT, Math.max(minT, targetPos.x)) : containerWidth / 2;

    const minS = HALF_STAT + EDGE;
    const maxS = containerWidth - HALF_STAT - EDGE;
    statX = minS <= maxS ? Math.min(maxS, Math.max(minS, targetPos.x)) : containerWidth / 2;
  }
  const thoughtTailShift = targetPos
    ? Math.max(-HALF_THOUGHT + 16, Math.min(HALF_THOUGHT - 16, targetPos.x - thoughtX))
    : 0;
  // When Oli perches up high (e.g. windowsill under the top bar), show his speech & stat bubbles below him.
  const below = Boolean(targetPos && targetPos.y < 64);

  return (
    <div className="pointer-events-none absolute inset-0">
      {/* Tap-to-pet or sleep-dream murmur thought bubble */}
      <AnimatePresence>
        {dreamThought ? (
          <motion.div
            key={`dream-thought-${dreamThought.key}`}
            initial={{ opacity: 0, y: 12, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: -20, scale: [0.8, 1.03, 1, 0.96] }}
            transition={{ duration: 2.2, times: [0, 0.14, 0.82, 1], ease: 'easeOut' }}
            style={
              targetPos
                ? { left: `${thoughtX}px`, top: `${targetPos.y - 10}px` }
                : { left: pos.left, bottom: pos.bottom }
            }
            className={`absolute z-20 flex -translate-x-1/2 flex-col items-center ${
              targetPos ? '-translate-y-full' : ''
            }`}
          >
            <div className="rounded-2xl border border-indigo-300/80 bg-white/95 px-3 py-1 text-xs font-extrabold whitespace-nowrap text-indigo-950 shadow-md">
              {dreamThought.text}
            </div>
            <div
              style={{ transform: `translateX(${thoughtTailShift}px) rotate(45deg)` }}
              className="-mt-1 h-2 w-2 border-r border-b border-indigo-300/80 bg-white/95"
            />
          </motion.div>
        ) : tapHeartKey > 0 ? (
          <motion.div
            key={`tap-${tapHeartKey}`}
            initial={{ opacity: 0, y: below ? -8 : 12, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: below ? 8 : -18, scale: [0.8, 1.03, 1, 0.96] }}
            transition={{ duration: 1.8, times: [0, 0.15, 0.8, 1], ease: 'easeOut' }}
            style={
              targetPos
                ? { left: `${thoughtX}px`, top: `${below ? targetPos.y + 62 : targetPos.y - 10}px` }
                : { left: pos.left, bottom: pos.bottom }
            }
            className={`absolute z-20 flex -translate-x-1/2 flex-col items-center ${
              targetPos && !below ? '-translate-y-full' : ''
            }`}
          >
            {below && (
              <div
                style={{ transform: `translateX(${thoughtTailShift}px) rotate(225deg)` }}
                className="-mb-1 h-2 w-2 border-r border-b border-amber-900/10 bg-white/95"
              />
            )}
            <div className="rounded-2xl border border-amber-900/10 bg-white/95 px-3 py-1 text-xs font-extrabold whitespace-nowrap text-amber-950 shadow-md">
              {petLine}
            </div>
            {!below && (
              <div
                style={{ transform: `translateX(${thoughtTailShift}px) rotate(45deg)` }}
                className="-mt-1 h-2 w-2 border-r border-b border-amber-900/10 bg-white/95"
              />
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Floating stat bubbles (concurrent bursts stay visible on fast back-to-back taps) */}
      {statBursts.map((burst, burstIdx) => {
        const newerCount = statBursts.length - 1 - burstIdx;
        const liftPx = newerCount * 28;
        const statTop = targetPos
          ? (below ? Math.max(targetPos.y + 106, 118) : Math.max(targetPos.y - 12, 74)) - liftPx
          : 0;
        return (
          <div
            key={`bubbles-${burst.key}`}
            style={
              targetPos
                ? { left: `${statX}px`, top: `${statTop}px` }
                : { left: pos.left, bottom: `calc(${pos.bottom} + ${liftPx}px)` }
            }
            className={`absolute z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 transition-[top,bottom] duration-200 ${
              targetPos ? '-translate-y-full' : ''
            }`}
          >
            {burst.deltas.map(({ key, delta }, i) => {
              const meta = STAT_META[key];
              const Icon = STAT_ICONS[key];
              const positive = delta > 0;
              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 16, scale: 0.75 }}
                  animate={{ opacity: [0, 1, 1, 0], y: -56 - i * 10, scale: [0.75, 1.06, 1] }}
                  transition={{ duration: 1.9, delay: i * 0.14, ease: 'easeOut' }}
                  style={{ backgroundColor: meta.soft, borderColor: meta.color, color: '#3b2416' }}
                  className="flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold whitespace-nowrap shadow-md"
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                  <span>
                    {positive ? `+${delta}` : delta} {meta.label}
                  </span>
                </motion.div>
              );
            })}
          </div>
        );
      })}

      {/* Particle bursts */}
      {activeBursts.map((burst) =>
        burst.particles.length > 0 ? (
          <div key={`particles-${burst.key}`} className="absolute inset-0">
            {burst.particles.map((kind) => (
              <ParticleBurst key={kind} kind={kind} targetPos={targetPos} />
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}

function ParticleBurst({ kind, targetPos }: { kind: ParticleKind; targetPos?: { x: number; y: number } }) {
  const anchorStyle = (yOffset: number, fallbackBottom: string) =>
    targetPos
      ? { left: `${targetPos.x}px`, top: `${targetPos.y + yOffset}px` }
      : { left: '50%', bottom: fallbackBottom };

  if (kind === 'hearts') {
    const offsets = [-64, -36, -12, 16, 42, 68];
    const baseStyle = anchorStyle(10, '140px');
    return (
      <>
        {offsets.map((dx, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, x: dx * 0.3, y: 0, scale: 0.4 }}
            animate={{
              opacity: [0, 1, 1, 0],
              x: dx,
              y: -110 - (i % 3) * 22,
              scale: [0.4, 1.15, 0.9],
              rotate: dx * 0.3,
            }}
            transition={{ duration: 1.8, delay: i * 0.08, ease: 'easeOut' }}
            style={baseStyle}
            className="absolute -translate-x-1/2 text-xl"
          >
            {i % 2 === 0 ? '💖' : '🧡'}
          </motion.span>
        ))}
      </>
    );
  }

  if (kind === 'purr') {
    const notes = ['♪', '♡', '♫', '🧡', '♪'];
    const baseStyle = anchorStyle(8, '140px');
    return (
      <>
        {notes.map((sym, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          return (
            <motion.span
              key={i}
              initial={{ opacity: 0, x: side * 24, y: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0], x: side * (56 + i * 10), y: -60 - i * 14, scale: [0.6, 1.1, 0.9] }}
              transition={{ duration: 1.6, delay: i * 0.16, ease: 'easeOut' }}
              style={baseStyle}
              className="absolute -translate-x-1/2 text-lg font-bold text-amber-600"
            >
              {sym}
            </motion.span>
          );
        })}
      </>
    );
  }

  if (kind === 'ripples') {
    const ringStyle = anchorStyle(52, '60px');
    const dropStyle = anchorStyle(32, '90px');
    return (
      <>
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0.85, scale: 0.3 }}
            animate={{ opacity: 0, scale: 2.2 }}
            transition={{ duration: 1.5, delay: i * 0.25, ease: 'easeOut' }}
            style={ringStyle}
            className="absolute h-14 w-28 -translate-x-1/2 rounded-full border-2 border-sky-400"
          />
        ))}
        {[-38, -14, 14, 38].map((dx, i) => (
          <motion.span
            key={`d-${i}`}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], x: dx, y: [-10, -54, -20] }}
            transition={{ duration: 1.2, delay: i * 0.1 }}
            style={dropStyle}
            className="absolute -translate-x-1/2 text-base"
          >
            💧
          </motion.span>
        ))}
      </>
    );
  }

  if (kind === 'mist') {
    const clouds = [-60, -24, 16, 56];
    const cloudStyle = anchorStyle(18, '120px');
    const sparkStyle = anchorStyle(6, '140px');
    return (
      <>
        {clouds.map((dx, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: dx * 0.4, y: 10, scale: 0.5 }}
            animate={{ opacity: [0, 0.65, 0], x: dx, y: -70 - i * 10, scale: 1.6 }}
            transition={{ duration: 2.3, delay: i * 0.12, ease: 'easeOut' }}
            style={cloudStyle}
            className="absolute h-16 w-16 -translate-x-1/2 rounded-full bg-purple-300/60 blur-md"
          />
        ))}
        {[-44, 0, 44].map((dx, i) => (
          <motion.span
            key={`sp-${i}`}
            initial={{ opacity: 0, x: dx, y: 0 }}
            animate={{ opacity: [0, 1, 0], x: dx * 1.2, y: -80 }}
            transition={{ duration: 2, delay: 0.2 + i * 0.15 }}
            style={sparkStyle}
            className="absolute -translate-x-1/2 text-base"
          >
            ✨
          </motion.span>
        ))}
      </>
    );
  }

  if (kind === 'sparkles' || kind === 'stars') {
    const glyphs = kind === 'stars' ? ['⭐', '✨', '🌟', '✨', '⭐'] : ['✨', '🫧', '✨', '💛', '✨'];
    const xs = [-62, -30, 0, 32, 62];
    const baseStyle = anchorStyle(8, '140px');
    return (
      <>
        {xs.map((dx, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, x: dx * 0.5, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], x: dx, y: -85 - (i % 2) * 20, scale: [0.4, 1.2, 0.7] }}
            transition={{ duration: 1.5, delay: i * 0.09, ease: 'easeOut' }}
            style={baseStyle}
            className="absolute -translate-x-1/2 text-lg"
          >
            {glyphs[i]}
          </motion.span>
        ))}
      </>
    );
  }

  // crumbs
  const crumbStyle = anchorStyle(28, '110px');
  return (
    <>
      {[-28, -10, 12, 30].map((dx, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, x: dx * 0.4, y: 0 }}
          animate={{ opacity: [0, 1, 0], x: dx, y: -48 - i * 8 }}
          transition={{ duration: 1.2, delay: i * 0.1 }}
          style={crumbStyle}
          className="absolute -translate-x-1/2 text-sm"
        >
          😋
        </motion.span>
      ))}
    </>
  );
}
