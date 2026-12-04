import { AnimatePresence, motion } from 'framer-motion';
import { FastForward, HelpCircle, Sparkles, Trophy, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeMinigameReward,
  getFeatherSweetSpot,
  getTailCatchZone,
  isFeatherInSweetSpot,
  isTailInCatchZone,
  MINIGAME_ROUNDS,
  type CareAction,
} from '../data/actions';
import {
  BOX_SHUFFLE_ROUND_TIME_SEC,
  CAT_TRIVIA_ROUND_TIME_SEC,
  getPawPatternConfig,
  getSnackRoundConfig,
  PEEK_A_BOO_ROUND_TIME_SEC,
} from '../data/brainGames';
import {
  loadSeenTriviaIds,
  pickTriviaQuestions,
  saveSeenTriviaIds,
  type PreparedTriviaQuestion,
} from '../data/catTrivia';
import {
  hasSeenMinigameGuide,
  markMinigameGuideSeen,
  MINIGAME_GUIDES,
} from '../data/minigameGuides';
import { vibrate } from '../utils/feedback';
import { playSound } from '../utils/sound';
import {
  BoxShuffleGame,
  CatTriviaGame,
  PawPatternGame,
  PeekABooGame,
  SnackMatchGame,
  type BrainOutcomeReason,
} from './BrainMinigames';

export const MINIGAME_ROUND_TIME_SEC = 10.0;
export const FEATHER_ROUND_TIME_SEC = 6.0;
export const LASER_ROUND_TIME_SEC = 4.5;
export const TAIL_ROUND_TIME_SEC = 6.0;
export const MAX_LASER_POUNCES = 3;
export const LASER_HIT_RADIUS_PX = 22;

function pickFeatherCenter(roundIdx: number, prevCenter: number): number {
  if (roundIdx <= 0) return 50;
  return prevCenter <= 50
    ? 64 + Math.round(Math.random() * 10)
    : 26 + Math.round(Math.random() * 10);
}

function pickTailStartAngle(): number {
  return Math.round(135 + Math.random() * 90);
}

function pickLaserStartPos(): { x: number; y: number } {
  return {
    x: Math.round(22 + Math.random() * 56),
    y: Math.round(26 + Math.random() * 48),
  };
}

function getRoundDurationSec(actionId?: string, roundIdx: number = 0): number {
  switch (actionId) {
    case 'feather_wand':
      return FEATHER_ROUND_TIME_SEC;
    case 'tail_chase':
      return TAIL_ROUND_TIME_SEC;
    case 'peek_a_boo':
      return PEEK_A_BOO_ROUND_TIME_SEC;
    case 'box_shuffle':
      return BOX_SHUFFLE_ROUND_TIME_SEC;
    case 'paw_pattern':
      return getPawPatternConfig(roundIdx).timeSec;
    case 'snack_match':
      return getSnackRoundConfig(roundIdx).timeSec;
    case 'cat_trivia':
      return CAT_TRIVIA_ROUND_TIME_SEC;
    case 'laser_pointer':
    default:
      return LASER_ROUND_TIME_SEC;
  }
}

/** Polar-to-cartesian helper for drawing the SVG circular Nab Zone arc in Tail Spin. */
function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeTopArc(cx: number, cy: number, r: number, halfSpanDeg: number): string {
  const start = polarToCartesian(cx, cy, r, -halfSpanDeg);
  const end = polarToCartesian(cx, cy, r, halfSpanDeg);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

type RoundMissReason =
  | 'caught'
  | 'miss_tap'
  | 'timeout'
  | 'out_of_pounces'
  | BrainOutcomeReason;

export function PlayMinigameModal({
  action,
  catName: _catName,
  whimActive,
  onComplete,
  onCancel,
  skipIntro = false,
}: {
  action: CareAction | null;
  catName: string;
  whimActive: boolean;
  onComplete: (hits: number) => void;
  onCancel: () => void;
  /** Optional override (primarily for tests) to start directly in Round 1. */
  skipIntro?: boolean;
}) {
  const isFeather = action?.id === 'feather_wand';
  const isTail = action?.id === 'tail_chase';
  const isPeek = action?.id === 'peek_a_boo';
  const isBoxShuffle = action?.id === 'box_shuffle';
  const isPawPattern = action?.id === 'paw_pattern';
  const isSnackMatch = action?.id === 'snack_match';
  const isCatTrivia = action?.id === 'cat_trivia';
  const isComponentGame = isPeek || isBoxShuffle || isPawPattern || isSnackMatch || isCatTrivia;

  const roundDuration = getRoundDurationSec(action?.id, 0);

  const [showIntro, setShowIntro] = useState<boolean>(() =>
    Boolean(action && !skipIntro && !hasSeenMinigameGuide(action.id)),
  );
  const [introOpenedMidGame, setIntroOpenedMidGame] = useState(false);

  const [round, setRound] = useState(0);
  const [results, setResults] = useState<('hit' | 'miss')[]>([]);
  const [roundFeedback, setRoundFeedback] = useState<'hit' | 'miss' | null>(null);
  const [missReason, setMissReason] = useState<RoundMissReason | null>(null);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(roundDuration);
  const [timerPaused, setTimerPaused] = useState(false);
  const [pouncesLeft, setPouncesLeft] = useState(MAX_LASER_POUNCES);
  const [triviaBatch, setTriviaBatch] = useState<PreparedTriviaQuestion[]>(
    () => pickTriviaQuestions(MINIGAME_ROUNDS, loadSeenTriviaIds()).questions,
  );

  // Feather Pounce position & shifting sweet-spot center (0..100%)
  const [featherPos, setFeatherPos] = useState(12);
  const [featherCenter, setFeatherCenter] = useState(50);
  const posRef = useRef(12);
  const featherCenterRef = useRef(50);
  const dirRef = useRef<1 | -1>(1);

  // Tail Spin continuous unwrapped angle (deg, 0 = top 12 o'clock; never modulo-wrapped so rotation never snaps)
  const [tailAngle, setTailAngle] = useState(180);
  const tailAngleRef = useRef(180);
  const tailDirRef = useRef<1 | -1>(1);

  // Laser Zoomies 2D movement state (percentages inside arena)
  const [laserPos, setLaserPos] = useState({ x: 50, y: 50 });
  const [caughtPos, setCaughtPos] = useState<{ x: number; y: number } | null>(null);
  const [missPaws, setMissPaws] = useState<{ id: number; x: number; y: number }[]>([]);

  const laserPosRef = useRef({ x: 50, y: 50 });
  const laserVelRef = useRef({ vx: 50, vy: 40 });
  const laserNextTurnRef = useRef(0);
  const timeLeftRef = useRef(roundDuration);
  const timerPausedRef = useRef(false);
  const pouncesLeftRef = useRef(MAX_LASER_POUNCES);
  const pounceCooldownRef = useRef(false);
  const roundLockedRef = useRef(false);
  const completedHitsRef = useRef<number | null>(null);
  const missPawSeqRef = useRef(0);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const handlePauseTimer = useCallback((paused: boolean) => {
    timerPausedRef.current = paused;
    setTimerPaused(paused);
  }, []);

  const timersRef = useRef<number[]>([]);
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const safeTimeout = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const resetRoundPhysics = (actionId: string, roundIdx: number) => {
    const dur = getRoundDurationSec(actionId, roundIdx);
    setTimeLeft(dur);
    timeLeftRef.current = dur;
    const startPaused =
      actionId === 'box_shuffle' || actionId === 'snack_match' || actionId === 'paw_pattern';
    timerPausedRef.current = startPaused;
    setTimerPaused(startPaused);
    pouncesLeftRef.current = MAX_LASER_POUNCES;
    setPouncesLeft(MAX_LASER_POUNCES);
    pounceCooldownRef.current = false;
    roundLockedRef.current = false;

    const nextCenter = pickFeatherCenter(roundIdx, featherCenterRef.current);
    featherCenterRef.current = nextCenter;
    setFeatherCenter(nextCenter);
    posRef.current = nextCenter > 50 ? 10 : 90;
    dirRef.current = posRef.current < 50 ? 1 : -1;
    setFeatherPos(posRef.current);

    const startTail = pickTailStartAngle();
    tailAngleRef.current = startTail;
    tailDirRef.current = roundIdx % 2 === 1 ? -1 : 1;
    setTailAngle(startTail);

    setCaughtPos(null);
    setMissPaws([]);
    const startLaser = pickLaserStartPos();
    laserPosRef.current = startLaser;
    setLaserPos(startLaser);
    const angle = Math.random() * 2 * Math.PI;
    const speed = 85 + roundIdx * 50;
    laserVelRef.current = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    laserNextTurnRef.current = performance.now() + 260 + Math.random() * 300;
  };

  // Reset state whenever a new minigame action opens
  useEffect(() => {
    clearTimers();
    if (!action) return;
    setShowIntro(!skipIntro && !hasSeenMinigameGuide(action.id));
    setIntroOpenedMidGame(false);
    setRound(0);
    setResults([]);
    setRoundFeedback(null);
    setMissReason(null);
    setFinished(false);
    completedHitsRef.current = null;

    if (action.id === 'cat_trivia') {
      const picked = pickTriviaQuestions(MINIGAME_ROUNDS, loadSeenTriviaIds());
      setTriviaBatch(picked.questions);
      saveSeenTriviaIds(picked.nextSeenIds);
    }

    resetRoundPhysics(action.id, 0);

    return () => clearTimers();
  }, [action, skipIntro]);

  const handleStartFromIntro = () => {
    if (!action) return;
    markMinigameGuideSeen(action.id);
    resetRoundPhysics(action.id, round);
    setShowIntro(false);
    setIntroOpenedMidGame(false);
    vibrate(15);
    playSound('pop');
  };

  const handleOpenHelp = () => {
    if (roundFeedback !== null || finished) return;
    setIntroOpenedMidGame(true);
    setShowIntro(true);
    vibrate(10);
  };

  const handleCloseButton = () => {
    if (completedHitsRef.current !== null) {
      const hits = completedHitsRef.current;
      completedHitsRef.current = null;
      clearTimers();
      onComplete(hits);
      return;
    }
    onCancel();
  };

  useEffect(() => {
    if (!action) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showIntro && introOpenedMidGame) {
          handleStartFromIntro();
        } else {
          handleCloseButton();
        }
        return;
      }
      // Let focused buttons (Help, Skip, Close, etc.) handle Enter/Space natively.
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;

      if ((e.key === ' ' || e.key === 'Enter') && showIntro) {
        e.preventDefault();
        handleStartFromIntro();
      } else if ((e.key === ' ' || e.key === 'Enter') && roundFeedback === null && !finished) {
        if (isFeather) {
          e.preventDefault();
          const hit = isFeatherInSweetSpot(posRef.current, round, featherCenterRef.current);
          advanceRound(hit ? 'hit' : 'miss', hit ? 'caught' : 'miss_tap');
        } else if (isTail) {
          e.preventDefault();
          const hit = isTailInCatchZone(tailAngleRef.current, round);
          advanceRound(hit ? 'hit' : 'miss', hit ? 'caught' : 'miss_tap');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [action, showIntro, introOpenedMidGame, isFeather, isTail, round, roundFeedback, finished, onCancel, onComplete]);

  // Main 60fps animation frame loop for movement & timer countdown
  useEffect(() => {
    if (!action || showIntro || roundFeedback !== null || finished) return;

    let frameId = 0;
    let lastTs = performance.now();

    // Speed scaling per round (crisp adult pacing)
    const featherSpeed = 112 + round * 30; // % per second (R1: 112, R2: 142, R3: 172)
    const tailSpeed = 235 + round * 68; // deg per second (R1: 235, R2: 303, R3: 371)
    const laserBaseSpeed = 85 + round * 50; // % per second (R1: 85, R2: 135, R3: 185)

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      // 1. Tick round timer (paused during shuffle/preview/watch animations)
      if (!timerPausedRef.current) {
        const nextTime = Math.max(0, timeLeftRef.current - dt);
        timeLeftRef.current = nextTime;
        setTimeLeft(nextTime);

        if (nextTime <= 0) {
          advanceRound('miss', 'timeout');
          return;
        }
      }

      // Component-based games manage their own UI without inline physics
      if (isComponentGame) {
        frameId = window.requestAnimationFrame(step);
        return;
      }

      // 2. Animate inline active game
      if (isFeather) {
        let next = posRef.current + dirRef.current * featherSpeed * dt;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        posRef.current = next;
        setFeatherPos(next);
      } else if (isTail) {
        // Unwrapped continuous angle so Oli's center head & tail never glitch at 360° -> 0°
        const nextAngle = tailAngleRef.current + tailDirRef.current * tailSpeed * dt;
        tailAngleRef.current = nextAngle;
        setTailAngle(nextAngle);
      } else {
        const MIN_X = 10;
        const MAX_X = 90;
        const MIN_Y = 14;
        const MAX_Y = 86;

        // Erratic darting heading jitter for laser pointer (sharper jukes in R2–R3)
        if (ts >= laserNextTurnRef.current) {
          const newAngle = Math.random() * 2 * Math.PI;
          laserVelRef.current = {
            vx: Math.cos(newAngle) * laserBaseSpeed,
            vy: Math.sin(newAngle) * laserBaseSpeed,
          };
          laserNextTurnRef.current = ts + (280 - round * 35) + Math.random() * (320 - round * 50);
        }

        let nx = laserPosRef.current.x + laserVelRef.current.vx * dt;
        let ny = laserPosRef.current.y + laserVelRef.current.vy * dt;

        // Bounce off walls with natural reflections
        if (nx <= MIN_X) {
          nx = MIN_X;
          laserVelRef.current.vx = Math.abs(laserVelRef.current.vx);
        } else if (nx >= MAX_X) {
          nx = MAX_X;
          laserVelRef.current.vx = -Math.abs(laserVelRef.current.vx);
        }

        if (ny <= MIN_Y) {
          ny = MIN_Y;
          laserVelRef.current.vy = Math.abs(laserVelRef.current.vy);
        } else if (ny >= MAX_Y) {
          ny = MAX_Y;
          laserVelRef.current.vy = -Math.abs(laserVelRef.current.vy);
        }

        laserPosRef.current = { x: nx, y: ny };
        setLaserPos({ x: nx, y: ny });
      }

      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [action, showIntro, isFeather, isTail, isComponentGame, round, roundFeedback, finished]);

  if (!action) return null;

  const advanceRound = (outcome: 'hit' | 'miss', reason?: RoundMissReason) => {
    if (roundLockedRef.current) return;
    roundLockedRef.current = true;
    const nextResults = [...results, outcome];
    setResults(nextResults);
    setRoundFeedback(outcome);
    setMissReason(reason ?? null);

    if (outcome === 'hit') {
      vibrate([30, 45, 30]);
      playSound('pop');
    } else {
      vibrate(35);
      playSound('miss');
    }

    const roundPauseMs = isCatTrivia ? 1650 : isBoxShuffle || isPawPattern ? 1000 : 650;
    const finishBannerDelayMs = isCatTrivia ? 1500 : isBoxShuffle || isPawPattern ? 900 : 550;

    if (nextResults.length >= MINIGAME_ROUNDS) {
      const totalHits = nextResults.filter((r) => r === 'hit').length;
      completedHitsRef.current = totalHits;
      safeTimeout(() => {
        setFinished(true);
      }, finishBannerDelayMs);
      safeTimeout(() => {
        if (completedHitsRef.current !== null) {
          const hits = completedHitsRef.current;
          completedHitsRef.current = null;
          onComplete(hits);
        }
      }, finishBannerDelayMs + 1000);
    } else {
      safeTimeout(() => {
        const nextRound = round + 1;
        setRound(nextRound);
        setRoundFeedback(null);
        setMissReason(null);
        setCaughtPos(null);
        setMissPaws([]);
        pounceCooldownRef.current = false;
        roundLockedRef.current = false;

        const dur = getRoundDurationSec(action.id, nextRound);
        timeLeftRef.current = dur;
        setTimeLeft(dur);
        const startPaused =
          action.id === 'box_shuffle' || action.id === 'snack_match' || action.id === 'paw_pattern';
        timerPausedRef.current = startPaused;
        setTimerPaused(startPaused);
        pouncesLeftRef.current = MAX_LASER_POUNCES;
        setPouncesLeft(MAX_LASER_POUNCES);

        // Shift feather zone to the opposite side and launch from the far end
        const nextCenter = pickFeatherCenter(nextRound, featherCenterRef.current);
        featherCenterRef.current = nextCenter;
        setFeatherCenter(nextCenter);
        posRef.current = nextCenter > 50 ? 10 : 90;
        dirRef.current = posRef.current < 50 ? 1 : -1;
        setFeatherPos(posRef.current);

        // Randomize tail starting position & alternate spin direction each round
        tailDirRef.current = nextRound % 2 === 1 ? -1 : 1;
        const startTail = pickTailStartAngle();
        tailAngleRef.current = startTail;
        setTailAngle(startTail);

        const startLaser = pickLaserStartPos();
        laserPosRef.current = startLaser;
        setLaserPos(startLaser);
        const speed = 85 + nextRound * 50;
        const angle = Math.random() * 2 * Math.PI;
        laserVelRef.current = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
        laserNextTurnRef.current = performance.now() + 240 + Math.random() * 280;
      }, roundPauseMs);
    }
  };

  const handleFeatherPounce = () => {
    if (roundFeedback !== null || finished) return;
    const hit = isFeatherInSweetSpot(posRef.current, round, featherCenterRef.current);
    advanceRound(hit ? 'hit' : 'miss', hit ? 'caught' : 'miss_tap');
  };

  const handleTailNab = () => {
    if (roundFeedback !== null || finished) return;
    const hit = isTailInCatchZone(tailAngleRef.current, round);
    advanceRound(hit ? 'hit' : 'miss', hit ? 'caught' : 'miss_tap');
  };

  const handleLaserArenaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (roundFeedback !== null || finished) return;
    if (!arenaRef.current) return;
    if (pounceCooldownRef.current) return;
    if (pouncesLeftRef.current <= 0) return;

    const rect = arenaRef.current.getBoundingClientRect();
    const tapX = e.clientX - rect.left;
    const tapY = e.clientY - rect.top;

    const dotPxX = (laserPosRef.current.x / 100) * rect.width;
    const dotPxY = (laserPosRef.current.y / 100) * rect.height;

    const dist = Math.hypot(tapX - dotPxX, tapY - dotPxY);

    if (dist <= LASER_HIT_RADIUS_PX) {
      setCaughtPos({ x: laserPosRef.current.x, y: laserPosRef.current.y });
      advanceRound('hit', 'caught');
    } else {
      pouncesLeftRef.current -= 1;
      const remaining = pouncesLeftRef.current;
      setPouncesLeft(remaining);

      // Missed pounce attempt: brief cooldown so you cannot drum-roll spam
      pounceCooldownRef.current = true;
      safeTimeout(() => {
        pounceCooldownRef.current = false;
      }, 260);

      const pctX = Math.round((tapX / rect.width) * 100);
      const pctY = Math.round((tapY / rect.height) * 100);
      const pawId = ++missPawSeqRef.current;
      setMissPaws((prev) => [...prev, { id: pawId, x: pctX, y: pctY }]);
      safeTimeout(() => {
        setMissPaws((prev) => prev.filter((p) => p.id !== pawId));
      }, 450);

      vibrate(20);

      if (remaining <= 0) {
        advanceRound('miss', 'out_of_pounces');
      }
    }
  };

  const hitsSoFar = results.filter((r) => r === 'hit').length;
  const reward = computeMinigameReward(hitsSoFar, MINIGAME_ROUNDS);
  const sweetSpot = getFeatherSweetSpot(round, featherCenter);
  const tailCatchZone = getTailCatchZone(round);

  const headerEmoji = isFeather
    ? '🪶'
    : isTail
      ? '🌀'
      : isPeek
        ? '🙈'
        : isBoxShuffle
          ? '📦'
          : isPawPattern
            ? '🐾'
            : isSnackMatch
              ? '🃏'
              : isCatTrivia
                ? '🧠'
                : '🔴';
  const headerTitle = isFeather
    ? 'Feather Pounce!'
    : isTail
      ? 'Tail Spin!'
      : isPeek
        ? 'Peek-a-Boo!'
        : isBoxShuffle
          ? 'Box Shuffle!'
          : isPawPattern
            ? 'Paw Pattern!'
            : isSnackMatch
              ? 'Snack Match!'
              : isCatTrivia
                ? 'Cat Trivia!'
                : 'Laser Zoomies!';
  const headerInstruction = isFeather
    ? 'Tap POUNCE in the green zone!'
    : isTail
      ? 'Nab his tail in the green zone!'
      : isPeek
        ? 'Boop Oli fast — skip any decoy mouse!'
        : isBoxShuffle
          ? 'Follow the treat under the cardboard boxes!'
          : isPawPattern
            ? 'Watch Oli’s paws and repeat the pattern!'
            : isSnackMatch
              ? 'Flip cards to match all of Oli’s treats!'
              : isCatTrivia
                ? 'Answer 3 quick cat & Oli questions!'
                : `Catch the red dot in ${MAX_LASER_POUNCES} pounces or less!`;

  const lowTimeThreshold = isCatTrivia
    ? 3.5
    : isSnackMatch
      ? 3.0
      : isFeather || isTail || isPeek || isBoxShuffle || isPawPattern
        ? 2.5
        : 2.0;

  // Tail Spin orbit coordinates (radius = 38% around center 50%, 50%)
  const tailRad = (tailAngle * Math.PI) / 180;
  const tailOrbitX = 50 + Math.sin(tailRad) * 38;
  const tailOrbitY = 50 - Math.cos(tailRad) * 38;
  const isTailCurrentlyInZone = isTailInCatchZone(tailAngle, round);
  // Smooth periodic head motion (sin/cos of tailRad) so Oli's head follows the tail without ever snapping at 360°
  const headOffsetX = Math.sin(tailRad) * 2.5;
  const headOffsetY = -Math.cos(tailRad) * 2.5;
  const headTiltDeg = Math.sin(tailRad) * 16;

  return (
    <AnimatePresence>
      <motion.div
        key="minigame-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      >
        <motion.div
          key="minigame-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="minigame-title"
          initial={{ opacity: 0, scale: 0.88, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 12 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[360px] touch-pan-y overflow-y-auto rounded-3xl border-2 border-amber-400/70 bg-[#fff8ef] p-4 text-amber-950 shadow-2xl"
        >
          {/* Header: Game title + Help / Skip / Close */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-amber-500/18 text-lg shadow-2xs">
                {headerEmoji}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 id="minigame-title" className="truncate font-display text-sm font-extrabold leading-tight text-amber-950">
                    {headerTitle}
                  </h2>
                  {whimActive && (
                    <span className="shrink-0 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950">
                      💭 2× Joy
                    </span>
                  )}
                </div>
                {!showIntro && (
                  <p className="text-[10px] font-bold text-amber-800/80">
                    {headerInstruction}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!showIntro && roundFeedback === null && !finished && (
                <button
                  type="button"
                  onClick={handleOpenHelp}
                  aria-label="How to play"
                  title="How to play"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-900/10 text-amber-900 hover:bg-amber-900/15 active:scale-95"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
              )}
              {/* Skip only while a round is live (or on intro): keep any hits already earned */}
              {roundFeedback === null && !finished && (
                <button
                  type="button"
                  onClick={() => onComplete(Math.max(1, hitsSoFar))}
                  className="flex h-8 items-center gap-0.5 rounded-full bg-amber-900/10 px-2.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-900/15 active:scale-95"
                  title="Skip minigame and play immediately"
                >
                  <FastForward className="h-3 w-3" />
                  <span>Skip</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseButton}
                aria-label={finished ? 'Claim reward and close' : 'Cancel play'}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-900/10 text-amber-900 hover:bg-amber-900/15 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showIntro ? (
            /* ---------------- HOW TO PLAY INTRO (Timer paused until player starts) ---------------- */
            <motion.div
              key="minigame-intro"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-3"
            >
              <div className="rounded-2xl border border-amber-900/12 bg-gradient-to-b from-[#fdf6ec] to-[#f4e6d0] p-3.5 shadow-inner">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black tracking-wider uppercase text-amber-900">
                    How to Play
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-800">
                    3/3 = +1 🍬 point
                  </span>
                </div>

                <ul className="flex flex-col gap-2">
                  {(MINIGAME_GUIDES[action.id]?.steps ?? []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs font-bold leading-snug text-amber-950">
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xl bg-white/90 text-sm shadow-2xs ring-1 ring-amber-900/10"
                      >
                        {step.emoji}
                      </span>
                      <span className="pt-0.5">{step.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={handleStartFromIntro}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 font-display text-base font-black text-white shadow-lg transition-transform active:scale-95"
              >
                <span>
                  {introOpenedMidGame
                    ? `🐾 Resume Round ${Math.min(MINIGAME_ROUNDS, round + 1)}`
                    : '🐾 Start Playing!'}
                </span>
              </button>

              {!introOpenedMidGame && (
                <p className="text-center text-[10px] font-bold text-amber-800/70">
                  Shown on your first try — tap ? anytime to see this again.
                </p>
              )}
            </motion.div>
          ) : (
            <>
              {/* 3-Round Score Tracker with Countdown Badge */}
              <div className="mb-3 flex items-center justify-between rounded-2xl bg-amber-950/6 px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-extrabold whitespace-nowrap text-amber-900">
                    {`Round ${Math.min(MINIGAME_ROUNDS, round + 1)} of ${MINIGAME_ROUNDS}`}
                  </span>
                  {roundFeedback === null && !finished && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black whitespace-nowrap tabular-nums transition-colors ${
                        timerPaused
                          ? 'bg-amber-900/8 text-amber-900/60'
                          : timeLeft <= lowTimeThreshold
                            ? 'bg-rose-500/20 text-rose-700 animate-pulse'
                            : 'bg-amber-900/10 text-amber-900'
                      }`}
                    >
                      {`⏱️ ${Math.max(0, timeLeft).toFixed(1)}s`}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: MINIGAME_ROUNDS }).map((_, i) => {
                    const res = results[i];
                    return (
                      <span
                        key={i}
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black transition-transform ${
                          res === 'hit'
                            ? 'scale-110 bg-emerald-500 text-white shadow-xs'
                            : res === 'miss'
                              ? 'bg-rose-500/20 text-rose-700'
                              : i === round
                                ? 'border-2 border-amber-500 bg-white text-amber-900'
                                : 'bg-amber-950/10 text-amber-900/40'
                        }`}
                      >
                        {res === 'hit' ? '🐾' : res === 'miss' ? '×' : i + 1}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Game Arena */}
              {!finished ? (
                isPeek ? (
                  <PeekABooGame
                    round={round}
                    roundFeedback={roundFeedback}
                    missReason={missReason}
                    timeLeft={timeLeft}
                    finished={finished}
                    onRoundResult={advanceRound}
                    onPauseTimer={handlePauseTimer}
                  />
                ) : isBoxShuffle ? (
              <BoxShuffleGame
                round={round}
                roundFeedback={roundFeedback}
                missReason={missReason}
                timeLeft={timeLeft}
                finished={finished}
                onRoundResult={advanceRound}
                onPauseTimer={handlePauseTimer}
              />
            ) : isPawPattern ? (
              <PawPatternGame
                round={round}
                roundFeedback={roundFeedback}
                missReason={missReason}
                timeLeft={timeLeft}
                finished={finished}
                onRoundResult={advanceRound}
                onPauseTimer={handlePauseTimer}
              />
            ) : isSnackMatch ? (
              <SnackMatchGame
                round={round}
                roundFeedback={roundFeedback}
                missReason={missReason}
                timeLeft={timeLeft}
                finished={finished}
                onRoundResult={advanceRound}
                onPauseTimer={handlePauseTimer}
              />
            ) : isCatTrivia ? (
              <CatTriviaGame
                round={round}
                roundFeedback={roundFeedback}
                missReason={missReason}
                timeLeft={timeLeft}
                finished={finished}
                question={triviaBatch[round] ?? triviaBatch[0]}
                onRoundResult={advanceRound}
                onPauseTimer={handlePauseTimer}
              />
            ) : isFeather ? (
              /* ---------------- GAME 1: FEATHER POUNCE REFLEX ---------------- */
              <div className="flex flex-col items-center gap-3">
                <div className="relative flex h-28 w-full flex-col justify-between overflow-hidden rounded-2xl border border-amber-900/12 bg-gradient-to-b from-amber-100/70 to-amber-50 p-3 shadow-inner">
                  {/* Round Countdown Progress Bar */}
                  <div className="relative z-10 h-1.5 w-full overflow-hidden rounded-full bg-amber-950/10">
                    <div
                      style={{
                        width: `${(Math.max(0, timeLeft) / FEATHER_ROUND_TIME_SEC) * 100}%`,
                      }}
                      className={`h-full transition-[width] duration-75 ${
                        timeLeft <= 2.0 ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    />
                  </div>

                  {/* Sweet spot target band */}
                  <div
                    style={{
                      left: `${sweetSpot.min}%`,
                      width: `${sweetSpot.max - sweetSpot.min}%`,
                    }}
                    className="pointer-events-none absolute top-4 bottom-2 rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-400/25 transition-all"
                  >
                    <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] leading-none font-black tracking-wider whitespace-nowrap text-white uppercase">
                      Pounce Zone
                    </span>
                  </div>

                  {/* Moving feather indicator */}
                  <div className="relative mt-auto mb-1 h-10 w-full">
                    <div
                      style={{ left: `${featherPos}%` }}
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-none"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-2xl shadow-md ring-2 ring-amber-400">
                        🪶
                      </div>
                    </div>
                  </div>
                </div>

                {/* Oli's reaction & hunting status text */}
                <div aria-live="polite" className="flex min-h-8 items-center justify-center gap-1.5 px-1 text-center text-[11px] font-extrabold text-amber-900">
                  <span>🐱</span>
                  <span>
                    {roundFeedback === 'hit'
                      ? 'Caught it! ✨'
                      : roundFeedback === 'miss'
                        ? missReason === 'timeout'
                          ? 'Time’s up!'
                          : 'Missed!'
                        : 'Wait for the green zone...'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleFeatherPounce}
                  disabled={roundFeedback !== null || finished}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 font-display text-base font-black text-white shadow-lg transition-transform active:scale-95 disabled:opacity-60"
                >
                  <span>🐾 POUNCE!</span>
                </button>
              </div>
            ) : isTail ? (
              /* ---------------- GAME 2: SOLO TAIL SPIN CHASE ---------------- */
              <div className="flex flex-col items-center gap-3">
                <div className="relative flex h-48 w-full flex-col items-center justify-between overflow-hidden rounded-2xl border border-amber-900/12 bg-gradient-to-b from-amber-100/70 to-[#fdf6ec] p-3 shadow-inner">
                  {/* Round Countdown Progress Bar */}
                  <div className="relative z-10 h-1.5 w-full overflow-hidden rounded-full bg-amber-950/10">
                    <div
                      style={{
                        width: `${(Math.max(0, timeLeft) / TAIL_ROUND_TIME_SEC) * 100}%`,
                      }}
                      className={`h-full transition-[width] duration-75 ${
                        timeLeft <= 2.5 ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    />
                  </div>

                  {/* Circular 360° Tail Spin Ring */}
                  <div className="relative my-auto flex h-36 w-36 items-center justify-center">
                    {/* SVG ring + green Nab Zone arc at top */}
                    <svg viewBox="0 0 120 120" className="pointer-events-none absolute inset-0 h-full w-full">
                      <circle
                        cx={60}
                        cy={60}
                        r={45.5}
                        fill="none"
                        stroke="rgba(120, 53, 15, 0.14)"
                        strokeWidth={9}
                        strokeDasharray="6 5"
                      />
                      <path
                        d={describeTopArc(60, 60, 45.5, tailCatchZone.halfSpanDeg)}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth={11}
                        strokeLinecap="round"
                        opacity={isTailCurrentlyInZone ? 0.95 : 0.65}
                      />
                    </svg>

                    {/* Nab Zone pill at 12 o'clock */}
                    <span className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] leading-none font-black tracking-wider whitespace-nowrap text-white uppercase shadow-xs">
                      Nab Zone
                    </span>

                    {/* Center Oli smoothly tracking his tail without loop-wrap snaps */}
                    <div className="flex flex-col items-center justify-center rounded-full bg-white/85 px-2.5 py-1.5 shadow-xs ring-1 ring-amber-900/10">
                      <span
                        style={{
                          transform: `translate(${headOffsetX.toFixed(2)}px, ${headOffsetY.toFixed(2)}px) rotate(${headTiltDeg.toFixed(2)}deg)`,
                        }}
                        className="inline-block text-2xl leading-none select-none transition-none"
                      >
                        🐱
                      </span>
                      <span className="mt-0.5 text-[9px] font-black text-amber-800/80">
                        {round % 2 === 1 ? '↺ Spin' : '↻ Spin'}
                      </span>
                    </div>

                    {/* Orbiting ginger-and-white tail tip */}
                    <div
                      style={{ left: `${tailOrbitX}%`, top: `${tailOrbitY}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-none"
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-md ring-2 transition-transform ${
                          isTailCurrentlyInZone ? 'scale-110 ring-emerald-500' : 'ring-amber-400'
                        }`}
                      >
                        <svg viewBox="0 0 32 32" className="h-6 w-6">
                          {/* Ginger tail with tabby stripes and Oli's white tip */}
                          <path
                            d="M7 24 C10 15 17 9 25 8"
                            stroke="#f08a3c"
                            strokeWidth={6.5}
                            strokeLinecap="round"
                            fill="none"
                          />
                          <path
                            d="M9 21 C12 15 16 11 21 9"
                            stroke="#d2681f"
                            strokeWidth={6.5}
                            strokeDasharray="3 3.5"
                            fill="none"
                          />
                          <path
                            d="M21 9 C23 8.3 24.5 8 25.5 8"
                            stroke="#fff6ea"
                            strokeWidth={6.5}
                            strokeLinecap="round"
                            fill="none"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Oli's reaction & status text */}
                <div aria-live="polite" className="flex min-h-8 items-center justify-center gap-1.5 px-1 text-center text-[11px] font-extrabold text-amber-900">
                  <span>🐱</span>
                  <span>
                    {roundFeedback === 'hit'
                      ? 'Got his own tail! 🌀✨'
                      : roundFeedback === 'miss'
                        ? missReason === 'timeout'
                          ? 'Time’s up!'
                          : 'Dizzy miss! 💫'
                        : 'Tap NAB TAIL when the white tip hits the green arc!'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleTailNab}
                  disabled={roundFeedback !== null || finished}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 font-display text-base font-black text-white shadow-lg transition-transform active:scale-95 disabled:opacity-60"
                >
                  <span>🌀 NAB TAIL!</span>
                </button>
              </div>
            ) : (
              /* ---------------- LASER ZOOMIES CHASE ---------------- */
              <div className="flex flex-col items-center gap-3">
                <div
                  ref={arenaRef}
                  onPointerDown={handleLaserArenaPointerDown}
                  className="relative flex h-48 w-full select-none flex-col justify-between overflow-hidden rounded-2xl border-2 border-amber-900/15 bg-gradient-to-b from-[#fdf6ec] to-[#f4e6d0] p-3 shadow-inner cursor-crosshair touch-none"
                >
                  {/* Cozy living room rug grid texture */}
                  <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#78350f_1px,transparent_1px)] [background-size:12px_12px]" />

                  {/* Top HUD: Round Countdown Progress Bar + Pounces Left */}
                  <div className="relative z-10 flex flex-col gap-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-950/10">
                      <div
                        style={{
                          width: `${(Math.max(0, timeLeft) / LASER_ROUND_TIME_SEC) * 100}%`,
                        }}
                        className={`h-full transition-[width] duration-75 ${
                          timeLeft <= 2.0 ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                      />
                    </div>

                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10px] font-black tracking-wide uppercase text-amber-900/60">
                        Pounces Left
                      </span>
                      <div className="flex items-center gap-1.5" aria-label={`${pouncesLeft} pounces left`}>
                        {Array.from({ length: MAX_LASER_POUNCES }).map((_, i) => {
                          const active = i < pouncesLeft;
                          return (
                            <span
                              key={i}
                              className={`flex h-5 w-5 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                                active
                                  ? 'bg-amber-500/20 text-amber-900 shadow-2xs scale-100 ring-1 ring-amber-500/40'
                                  : 'bg-amber-950/5 text-amber-950/25 scale-90 grayscale'
                              }`}
                            >
                              🐾
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Temporary missed pounce paw prints on the rug */}
                  {missPaws.map((paw) => (
                    <div
                      key={paw.id}
                      style={{ left: `${paw.x}%`, top: `${paw.y}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl opacity-50 animate-ping"
                    >
                      🐾
                    </div>
                  ))}

                  {/* Trapped paw stamp when hit */}
                  {caughtPos && (
                    <div
                      style={{ left: `${caughtPos.x}%`, top: `${caughtPos.y}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/25 text-3xl shadow-lg ring-2 ring-emerald-400 animate-bounce"
                    >
                      🐾
                    </div>
                  )}

                  {/* Fast darting red laser dot with glowing halo */}
                  {!caughtPos && (
                    <div
                      style={{ left: `${laserPos.x}%`, top: `${laserPos.y}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-none"
                    >
                      {/* Pulsing red halo */}
                      <div className="absolute -inset-3 rounded-full bg-rose-500/30 blur-xs animate-ping" />
                      {/* Bright laser core with shadow glow */}
                      <div className="relative flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 shadow-[0_0_10px_#ef4444,0_0_20px_#f43f5e] ring-2 ring-rose-200">
                        <div className="h-1.5 w-1.5 rounded-full bg-white shadow-xs" />
                      </div>
                    </div>
                  )}

                  {/* Arena status message */}
                  <div className="relative z-10 flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-amber-900">
                    <span>🐱</span>
                    <span>
                      {roundFeedback === 'hit'
                        ? 'Caught it! ✨'
                        : roundFeedback === 'miss'
                          ? missReason === 'timeout'
                            ? 'Time’s up!'
                            : missReason === 'out_of_pounces'
                              ? 'Out of pounces!'
                              : 'Too fast!'
                          : pouncesLeft === 1
                            ? 'Last pounce! Make it count!'
                            : pouncesLeft === 2
                              ? 'Missed! 2 pounces left!'
                              : 'Track the red dot and tap to catch it!'}
                    </span>
                  </div>
                </div>
              </div>
            )
          ) : (
            /* ---------------- SUMMARY BANNER ---------------- */
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-b from-amber-200/70 to-amber-100/80 p-4 text-center"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
                {reward.tier === 'perfect' ? <Trophy className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
              </div>
              <h3 className="font-display text-base font-black text-amber-950">
                {reward.tier === 'perfect'
                  ? '3/3 Perfect! 🏆'
                  : reward.tier === 'great'
                    ? '2/3 Great! ✨'
                    : `${hitsSoFar}/3 Good effort! 🐾`}
              </h3>
              <p className="text-xs font-extrabold text-emerald-800">
                {reward.tier === 'perfect'
                  ? `+${reward.bonusJoy} Joy & +1 churu point 🍬`
                  : reward.tier === 'great'
                    ? `+${reward.bonusJoy} Joy`
                    : 'Nice try!'}
              </p>
            </motion.div>
          )}
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}