import { AnimatePresence, motion } from 'framer-motion';
import { DAILY_MOOD_JOY_BONUS } from '../utils/dailyMood';
import { DREAM_JOY_BOOST, type ActiveNapDream } from '../utils/napDreams';

export interface DreamBubbleProps {
  dream: ActiveNapDream | null;
  onPop: (dream: ActiveNapDream) => void;
  targetPos?: { x: number; y: number };
  /** Width of the play area, used to keep the dream cloud 100% inside mobile screen edges. */
  containerWidth?: number;
  /** True when today's Daily Mood is Sleepy Loaf (+4 extra Joy on dreams). */
  bonusMoodActive?: boolean;
  isNight?: boolean;
}

export function DreamBubble({
  dream,
  onPop,
  targetPos,
  containerWidth,
  bonusMoodActive = false,
  isNight = false,
}: DreamBubbleProps) {
  const totalJoy = DREAM_JOY_BOOST + (bonusMoodActive ? DAILY_MOOD_JOY_BONUS : 0);

  // Keep the dream cloud inside narrow phone edges while the trailing dream puffs angle toward Oli's head.
  const HALF_BUBBLE = 104;
  const EDGE = 8;
  let bubbleX = targetPos?.x ?? 0;
  if (targetPos && containerWidth && containerWidth > 0) {
    const min = HALF_BUBBLE + EDGE;
    const max = containerWidth - HALF_BUBBLE - EDGE;
    bubbleX = min <= max ? Math.min(max, Math.max(min, targetPos.x)) : containerWidth / 2;
  }
  const tailShift = targetPos
    ? Math.max(-HALF_BUBBLE + 20, Math.min(HALF_BUBBLE - 20, targetPos.x - bubbleX))
    : 0;

  const BUBBLE_HEIGHT = 68;
  const below = Boolean(targetPos && targetPos.y - 14 < BUBBLE_HEIGHT);

  const puffColor = isNight
    ? 'border-indigo-300/55 bg-indigo-950/92'
    : 'border-indigo-300/90 bg-white/95';

  const dreamTrail = (
    <div
      aria-hidden="true"
      className={`flex flex-col items-center gap-1 ${below ? 'mb-1 flex-col-reverse' : 'mt-1'}`}
    >
      <span
        style={{ transform: `translateX(${Math.round(tailShift * 0.58)}px)` }}
        className={`block h-2.5 w-2.5 rounded-full border-2 shadow-xs ${puffColor}`}
      />
      <span
        style={{ transform: `translateX(${Math.round(tailShift * 0.92)}px)` }}
        className={`block h-1.5 w-1.5 rounded-full border shadow-2xs ${puffColor}`}
      />
    </div>
  );

  return (
    <AnimatePresence>
      {dream && (
        <motion.button
          key={dream.instanceId}
          type="button"
          data-testid="nap-dream-bubble"
          onClick={() => onPop(dream)}
          initial={{ opacity: 0, y: 10, scale: 0.78 }}
          animate={{ opacity: 1, y: [0, -5, 0], scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 1.08 }}
          whileTap={{ scale: 0.93 }}
          style={
            targetPos
              ? { left: `${bubbleX}px`, top: `${below ? targetPos.y + 56 : targetPos.y - 14}px` }
              : { left: '72%', bottom: '318px' }
          }
          transition={{
            opacity: { duration: 0.28 },
            scale: { type: 'spring', stiffness: 320, damping: 22 },
            y: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' },
          }}
          title={`Oli is dreaming: ${dream.dream.label}`}
          aria-label={`Oli is dreaming about ${dream.dream.label}. Tap dream bubble for +${totalJoy} Joy.`}
          className={`pointer-events-auto absolute z-30 flex w-max -translate-x-1/2 cursor-pointer flex-col items-center focus-visible:outline-2 focus-visible:outline-indigo-400 ${
            targetPos && !below ? '-translate-y-full' : ''
          }`}
        >
          {below && dreamTrail}
          <div
            className={`flex items-center gap-2 rounded-3xl border-2 px-3 py-1.5 shadow-lg backdrop-blur-md ${
              isNight
                ? 'border-indigo-300/60 bg-gradient-to-br from-indigo-950/94 via-slate-900/94 to-indigo-900/90 text-indigo-50'
                : 'border-indigo-300/90 bg-gradient-to-br from-white/96 via-indigo-50/95 to-amber-50/90 text-indigo-950'
            }`}
          >
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-400/15">
              <span className="text-base leading-none select-none">{dream.dream.emoji}</span>
              <span className="absolute -top-1 -right-1 text-[10px] leading-none select-none">
                {dream.dream.accentEmoji}
              </span>
            </span>
            <div className="flex flex-col items-start leading-tight">
              <span className="font-display text-xs font-extrabold whitespace-nowrap">
                {dream.dream.label}
              </span>
              <span
                className={`text-[10px] font-extrabold whitespace-nowrap ${
                  bonusMoodActive
                    ? isNight
                      ? 'text-amber-300'
                      : 'text-amber-700'
                    : isNight
                      ? 'text-indigo-200'
                      : 'text-indigo-600'
                }`}
              >
                {bonusMoodActive ? `🍞 Sleepy Loaf · +${totalJoy} Joy` : `💭 Tap dream · +${totalJoy} Joy`}
              </span>
            </div>
          </div>
          {!below && dreamTrail}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
