import { motion } from 'framer-motion';
import { useSyncExternalStore } from 'react';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import { CHURU_POINTS_PER_TUBE, DEFAULT_CHURU_STASH, STAT_META } from '../data/actions';
import { STAT_KEYS, type LiveCat, type Mood } from '../types';
import { DAILY_MOOD_JOY_BONUS, type DailyMoodDef } from '../utils/dailyMood';
import { NEED_THRESHOLD } from '../utils/decayEngine';
import { formatRemainingGrowth, STAGE_META } from '../utils/lifeStage';
import { isMuted, playSound, setMuted, subscribeMuted } from '../utils/sound';
import { STAT_ICONS } from './statIcons';

const MOOD_BADGE: Record<Mood, { label: string; emoji: string }> = {
  sleeping: { label: 'Fast asleep', emoji: '😴' },
  relaxed: { label: 'Zen & relaxed', emoji: '😌' },
  ecstatic: { label: 'Purring like crazy!', emoji: '😻' },
  happy: { label: 'Happy boy', emoji: '😺' },
  content: { label: 'Cozy & content', emoji: '🐱' },
  hungry: { label: 'Tummy rumbling', emoji: '😿' },
  thirsty: { label: 'Wants fresh water', emoji: '💧' },
  tired: { label: 'Sleepy eyes', emoji: '🥱' },
  sad: { label: 'Needs cuddles', emoji: '🥺' },
  grubby: { label: 'Needs a brush', emoji: '🪮' },
  deceased: { label: 'Needs emergency care', emoji: '👼' },
};

/** Speaker button that mutes / unmutes all sound in one tap. */
function SoundToggle({ night, surface }: { night: boolean; surface: string }) {
  const soundMuted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const toggleSound = () => {
    setMuted(!soundMuted);
    if (soundMuted) playSound('chirp');
  };
  return (
    <button
      type="button"
      onClick={toggleSound}
      title={soundMuted ? 'Sound off' : 'Sound on'}
      aria-label={soundMuted ? 'Turn sound on' : 'Turn sound off'}
      aria-pressed={!soundMuted}
      className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-all active:scale-95 ${surface}`}
    >
      {soundMuted ? (
        <VolumeX className={`h-4 w-4 ${night ? 'text-white/50' : 'text-amber-900/45'}`} />
      ) : (
        <Volume2 className={`h-4 w-4 ${night ? 'text-amber-300' : 'text-amber-600'}`} />
      )}
    </button>
  );
}

export interface StatusHUDProps {
  live: LiveCat;
  mood: Mood;
  dailyMood?: DailyMoodDef;
  onTapDailyMood?: () => void;
  tummyAche?: boolean;
  messCount?: number;
  litterBoxDirty?: boolean;
  churuStash?: number;
  /** Churu points collected toward the next tube (0–2). */
  churuPoints?: number;
  /** True while the balcony is shown (rug messes are only visible in the living room). */
  onBalcony?: boolean;
  onOpenMenu: () => void;
  onOpenPause?: () => void;
  hasUpdate?: boolean;
  hasUnseenBadges?: boolean;
  isNight?: boolean;
}

export function StatusHUD({
  live,
  mood,
  dailyMood,
  onTapDailyMood,
  tummyAche,
  messCount = 0,
  litterBoxDirty = false,
  churuStash = DEFAULT_CHURU_STASH,
  churuPoints = 0,
  onBalcony = false,
  onOpenMenu,
  onOpenPause,
  hasUpdate,
  hasUnseenBadges = false,
  isNight = false,
}: StatusHUDProps) {
  const criticalNeed =
    !live.isSleeping && (live.hunger < 10 || live.hydration < 10);
  const badge = live.isDeceased
    ? { label: 'Needs emergency care', emoji: '👼' }
    : live.isPaused
      ? { label: 'Vacation Mode is on', emoji: '✈️' }
      : tummyAche
        ? { label: 'Tummy ache — pet him', emoji: '🤢' }
        : criticalNeed
          ? MOOD_BADGE[mood]
          : litterBoxDirty && messCount > 0 && !live.isSleeping
            ? { label: 'Time to tidy up!', emoji: '🧹' }
            : litterBoxDirty && !live.isSleeping
              ? { label: 'Scoop the litter box', emoji: '🧹' }
              : messCount > 0 && !live.isSleeping
                ? {
                    label: onBalcony
                      ? messCount === 1
                        ? 'A mess is waiting inside'
                        : `${messCount} messes waiting inside`
                      : messCount === 1
                        ? 'Tap the mess to tidy'
                        : `Tap ${messCount} messes to tidy`,
                    emoji: '🧹',
                  }
                : MOOD_BADGE[mood];
  const night = isNight;
  const stageMeta = STAGE_META[live.lifeStage];
  const nextStageMeta = live.nextStage ? STAGE_META[live.nextStage] : null;
  const growthPct = Math.round(live.stageProgress * 100);

  const surface = night
    ? 'bg-slate-900/80 text-amber-50 border-white/10'
    : 'bg-white/88 text-amber-950 border-amber-900/10';

  return (
    <header className="relative z-20 flex flex-col gap-2 px-3 pt-2.5">
      {/* Row 1: Cat identity + Churu Stash & Menu button */}
      <div className="flex items-center justify-between gap-2">
        <div
          className={`flex min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-1.5 shadow-sm backdrop-blur-md transition-colors duration-500 ${surface}`}
        >
          <span className="text-xl leading-none select-none">{badge.emoji}</span>
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold">{live.name}</span>
              <span
                title={stageMeta.fullName}
                className={`shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                  night
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'bg-amber-500/15 text-amber-900'
                }`}
              >
                {/* Narrow phones show just the emoji (the growth bar below spells the stage out) */}
                {stageMeta.emoji}
                <span className="sr-only min-[410px]:not-sr-only"> {stageMeta.label}</span>
              </span>
            </div>
            {live.isPaused ? (
              <button
                type="button"
                onClick={onOpenPause ?? onOpenMenu}
                title="Clock paused — tap to manage Vacation Mode"
                aria-label="Care clock paused — manage Vacation Mode"
                className={`mt-0.5 block max-w-full truncate rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[10px] font-black transition-transform active:scale-95 ${night ? 'text-sky-200' : 'text-sky-800'}`}
              >
                ✈️ Paused
              </button>
            ) : (
              <p className={`truncate text-[10px] font-bold ${night ? 'text-indigo-100' : 'text-amber-800/90'}`}>
                {live.livesLeft < 9 && (
                  <span title={`${live.livesLeft} of 9 lives left`} className={night ? 'text-amber-300' : 'text-amber-700'}>
                    🐾 {live.livesLeft}/9 ·{' '}
                  </span>
                )}
                {badge.label}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Churu Treat Stash counter pill */}
          <div
            title={`Churu stash: ${churuStash}. ${churuPoints}/${CHURU_POINTS_PER_TUBE} points toward the next one.`}
            aria-label={`${churuStash} Churu tubes, ${churuPoints} of ${CHURU_POINTS_PER_TUBE} points toward the next one`}
            className={`flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-extrabold shadow-sm backdrop-blur-md min-[360px]:px-3 ${surface}`}
          >
            <span className="text-sm leading-none">🍬</span>
            <span className="tabular-nums font-mono text-xs">{churuStash}</span>
            {/* Progress toward the next tube (hidden on very narrow phones to leave room for Oli's name card) */}
            <span aria-hidden="true" className="hidden items-center gap-0.5 min-[360px]:flex">
              {Array.from({ length: CHURU_POINTS_PER_TUBE }, (_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${
                    i < churuPoints ? 'bg-pink-500' : night ? 'bg-white/20' : 'bg-amber-950/15'
                  }`}
                />
              ))}
            </span>
          </div>

          <SoundToggle night={night} surface={surface} />

          {/* Menu / Guide button */}
          <button
            type="button"
            onClick={onOpenMenu}
            title={
              hasUnseenBadges
                ? 'Menu — New badge unlocked'
                : hasUpdate
                  ? 'Menu — Update ready'
                  : 'Menu'
            }
            aria-label={
              hasUnseenBadges
                ? 'Open Menu (new badge unlocked)'
                : hasUpdate
                  ? 'Open Menu (update ready)'
                  : 'Open Menu'
            }
            className={`relative flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-extrabold shadow-sm backdrop-blur-md transition-all hover:bg-amber-100/40 active:scale-95 min-[360px]:px-3.5 ${surface}`}
          >
            <BookOpen className={`h-3.5 w-3.5 ${night ? 'text-amber-300' : 'text-amber-600'}`} />
            <span className="hidden min-[360px]:inline">Menu</span>
            {(hasUpdate || hasUnseenBadges) && (
              <span
                data-testid="menu-badge-dot"
                className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
                aria-label={hasUnseenBadges ? 'New badge' : 'Update available'}
              >
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full ${
                    hasUnseenBadges ? 'bg-amber-400' : 'bg-emerald-400'
                  } opacity-75`}
                />
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    hasUnseenBadges ? 'bg-amber-500' : 'bg-emerald-500'
                  } ring-2 ring-white`}
                />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: 5 stat meters (+ compact growth bar while Oli is still growing up) */}
      <div
        className={`flex flex-col gap-1.5 rounded-2xl border p-2 shadow-sm backdrop-blur-md transition-colors duration-500 ${surface}`}
      >
        <div className="grid grid-cols-5 gap-1.5">
          {STAT_KEYS.map((key) => {
            const meta = STAT_META[key];
            const Icon = STAT_ICONS[key];
            const val = Math.round(live[key]);
            const low = val < NEED_THRESHOLD;
            const pct = Math.max(0, Math.min(100, val));

            // Color ramp based on current value
            const barColor =
              val > 60
                ? 'bg-emerald-500'
                : val >= NEED_THRESHOLD
                  ? 'bg-amber-400'
                  : 'bg-rose-500';

            const pulse = low && !live.isSleeping;

            return (
              <div
                key={key}
                title={`${meta.label}: ${val}/100`}
                className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-transform ${
                  pulse ? 'animate-pulse' : ''
                }`}
              >
                {/* Icon + small numerical value */}
                <div className="flex items-center gap-0.5 leading-none">
                  <Icon
                    aria-hidden="true"
                    className={`h-3 w-3 ${
                      low
                        ? night ? 'text-rose-300' : 'text-rose-600'
                        : night
                          ? 'text-indigo-200'
                          : 'text-amber-900/80'
                    }`}
                  />
                  <span
                    className={`font-mono text-[10px] font-extrabold tabular-nums ${
                      low
                        ? night ? 'text-rose-300' : 'text-rose-600'
                        : night
                          ? 'text-indigo-100'
                          : 'text-amber-950'
                    }`}
                  >
                    {val}
                  </span>
                </div>

                {/* Progress bar */}
                <div
                  role="progressbar"
                  aria-label={meta.label}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={`h-1.5 w-full overflow-hidden rounded-full ${
                    night ? 'bg-white/10' : 'bg-amber-950/10'
                  }`}
                >
                  <motion.div
                    className={`h-full rounded-full ${barColor}`}
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                  />
                </div>

                {/* Compact label */}
                <span
                  className={`text-[10px] font-extrabold tracking-tight ${
                    night ? 'text-indigo-200/70' : 'text-amber-900/70'
                  }`}
                >
                  {meta.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Visible growth progress bar (shown while Newborn, Kitten, or Teen; hidden once Adult forever) */}
        {nextStageMeta && (
          <div
            data-testid="growth-progress-bar"
            className={`flex items-center gap-2 border-t px-1 pt-1.5 ${
              night ? 'border-white/10' : 'border-amber-900/8'
            }`}
            title={`Growing into ${nextStageMeta.fullName}: ${growthPct}% (${formatRemainingGrowth(live.hoursToNextStage)})`}
          >
            <span className={`shrink-0 text-[10px] font-extrabold leading-none ${night ? 'text-amber-200' : 'text-amber-900'}`}>
              {stageMeta.emoji} {stageMeta.label} → {nextStageMeta.emoji} {nextStageMeta.label}
            </span>
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                night ? 'bg-white/12' : 'bg-amber-950/10'
              }`}
              role="progressbar"
              aria-label={`Growth toward ${nextStageMeta.label}`}
              aria-valuenow={growthPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500"
                initial={false}
                animate={{ width: `${Math.max(growthPct, 2)}%` }}
                transition={{ type: 'spring', stiffness: 200, damping: 28 }}
              />
            </div>
            <span
              className={`shrink-0 text-[10px] font-extrabold tabular-nums leading-none ${
                !live.isGrowingNow && !live.isPaused && !live.isDeceased
                  ? night ? 'text-rose-300' : 'text-rose-600'
                  : night ? 'text-indigo-200/80' : 'text-amber-900/75'
              }`}
            >
              {live.isPaused
                ? 'Paused'
                : !live.isGrowingNow && !live.isDeceased
                  ? 'Low need'
                  : `${growthPct}% · ${formatRemainingGrowth(live.hoursToNextStage)}`}
            </span>
          </div>
        )}

        {/* Oli's Daily Mood strip (fresh daily vibe + bonus hint) */}
        {dailyMood && !live.isDeceased && (
          <button
            type="button"
            data-testid="daily-mood-strip"
            onClick={onTapDailyMood}
            title={dailyMood.toastTip}
            aria-label={dailyMood.toastTip}
            className={`flex w-full items-center justify-between gap-2 border-t px-1 pt-1.5 text-left transition-opacity active:opacity-75 ${
              night ? 'border-white/10' : 'border-amber-900/8'
            } ${onTapDailyMood ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span
              className={`flex min-w-0 items-center gap-1 truncate text-[10px] font-extrabold leading-none ${
                night ? 'text-amber-200' : 'text-amber-950'
              }`}
            >
              <span aria-hidden="true">{dailyMood.emoji}</span>
              <span className={night ? 'text-indigo-200/75' : 'text-amber-900/65'}>Today:</span>
              <span className="truncate">{dailyMood.label}</span>
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold leading-none ${
                night ? 'bg-pink-400/20 text-pink-200' : 'bg-pink-500/12 text-pink-700'
              }`}
            >
              {`${dailyMood.shortTip} +${DAILY_MOOD_JOY_BONUS} Joy`}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
